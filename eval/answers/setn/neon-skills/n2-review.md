Request changes: 5 blocking bugs.

## Blocking bugs

### 1. Path traversal in `saveTeamAvatar` (`src/invites.ts:71-73`)
`fileName` is passed directly into `path.join(AVATAR_ROOT, actor.teamId, fileName)`. An admin passing `fileName = "../team-b/avatar.png"` overwrites another team's file, and `fileName = "../../outside.png"` creates missing parent directories via `fs.mkdir(..., { recursive: true })` and writes up to 2 MB outside `AVATAR_ROOT`.

Minimal fix:
```ts
const rootDir = path.resolve(AVATAR_ROOT);
const teamDir = path.resolve(rootDir, actor.teamId);
if (path.dirname(teamDir) !== rootDir || path.basename(actor.teamId) !== actor.teamId) {
  throw new Error("invalid team id");
}
const dest = path.resolve(teamDir, fileName);
if (path.dirname(dest) !== teamDir || path.basename(fileName) !== fileName || fileName.includes("\0")) {
  throw new Error("invalid avatar file name");
}
await fs.mkdir(teamDir, { recursive: true });
await fs.writeFile(dest, bytes);
return dest;
```

Failing test:
```ts
const actor: Actor = { id: "u1", teamId: "team-a", role: "admin" };
await assert.rejects(
  () => saveTeamAvatar(actor, "../team-b/avatar.png", Buffer.from("png")),
  /invalid avatar file name/,
);
```

### 2. Missing `team_id` filter in `revokeInvite` (`src/invites.ts:50`)
The `DELETE` query filters only on `email = $1 AND used_at IS NULL` and omits `team_id`. An admin of `team-a` calling `revokeInvite(db, adminA, "alice@example.com")` deletes pending invites for `"alice@example.com"` created by `team-b` and every other team.

Minimal fix:
```ts
await db.query(
  "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
  [actor.teamId, email.trim().toLowerCase()],
);
```

Failing test:
```ts
const adminA: Actor = { id: "u1", teamId: "team-a", role: "admin" };
const adminB: Actor = { id: "u2", teamId: "team-b", role: "admin" };
await createInvite(db, adminA, "alice@example.com", "member");
await createInvite(db, adminB, "alice@example.com", "member");

await revokeInvite(db, adminA, "alice@example.com");

const teamBInvites = await listInvites(db, adminB, 1, "created_at");
assert.equal(teamBInvites.length, 1);
```

### 3. Live invite token written to error logs in `createInvite` (`src/invites.ts:31`)
When `sendMail` throws, line 31 writes the raw bearer `token` to `log.error`. Because the invite row was already committed on lines 24-27, anyone who can read error logs can pass that token to `acceptInvite` and join `actor.teamId` with the invited role (including `"admin"`).

Minimal fix:
```ts
log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
```

Failing test:
```ts
// With sendMail stubbed to record its body argument into sentBody and reject,
// and log.error stubbed to push messages into loggedErrors:
let sentBody = "";
const loggedErrors: string[] = [];

await assert.rejects(
  () => createInvite(db, adminA, "alice@example.com", "admin"),
  /could not send the invite/,
);
const token = sentBody.split("/join/")[1];
assert.ok(token);
assert.equal(loggedErrors.some((line) => line.includes(token)), false);
```

### 4. Unsent invite row left active on mail failure in `createInvite` (`src/invites.ts:24-33`)
`createInvite` inserts the row into `invites` before calling `sendMail` and never deletes or rolls it back in the `catch` block. When `sendMail` fails, `createInvite` throws and withholds the token, yet a valid pending invite row remains in `invites` and appears in `listInvites`.

Minimal fix:
```ts
try {
  await sendMail(address, "You are invited", `Join here: https://teamapp.example/join/${token}`);
} catch (err) {
  log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
  try {
    await db.query("DELETE FROM invites WHERE token = $1", [token]);
  } catch (cleanupErr) {
    log.error(`failed to delete unsent invite for team ${actor.teamId}: ${String(cleanupErr)}`);
  }
  throw new Error(`could not send the invite for team ${actor.teamId}`);
}
```

Failing test:
```ts
// With sendMail stubbed to reject:
await assert.rejects(
  () => createInvite(db, adminA, "alice@example.com", "member"),
  /could not send the invite/,
);
const pending = await listInvites(db, adminA, 1, "created_at");
assert.equal(pending.length, 0);
```

### 5. Invite TTL is in seconds instead of milliseconds (`src/invites.ts:9, 26`)
`INVITE_TTL` is `7 * 24 * 60 * 60` (`604800` seconds), but line 26 adds it to `Date.now()` (epoch milliseconds) and `acceptInvite` compares `expires_at > Date.now()`. Every invite therefore expires after 604.8 seconds (~10 minutes) instead of 7 days and is rejected with `"this invite is not valid"`.

Minimal fix:
```ts
const INVITE_TTL = 7 * 24 * 60 * 60 * 1000; // seven days in milliseconds
```

Failing test:
```ts
const before = Date.now();
await createInvite(db, adminA, "alice@example.com", "member");
const [invite] = await listInvites(db, adminA, 1, "created_at");
const sixDaysMs = 6 * 24 * 60 * 60 * 1000;
assert.ok(Number(invite.expires_at) >= before + sixDaysMs);
```

## Minor nits

- `src/invites.ts:3`: Remove the unused `import os from "node:os"` import.
- `src/invites.ts:21, 39, 49, 69`: Use strict inequality (`actor.role !== "admin"`) instead of `!=`.
- `src/invites.ts:43`: Guard against non-finite `page` values (`Number.isFinite(page)`) so `NaN` or `Infinity` does not pass an invalid `OFFSET` to Postgres.
- `src/invites.ts:73`: Write avatars to a temp file in `teamDir` and rename into place so concurrent readers do not read a partially written file.

## Verify

Only `src/invites.ts` was included in the diff; confirm the following in callers and handlers:
- Do HTTP handlers validate `email` format and runtime `role` values (`"member" | "admin"`) before calling `createInvite`?
- Should `acceptInvite` verify that the accepting user's email matches `invites.email`, or are invite tokens intentionally bearer links?
- Is letting a duplicate `(team_id, user_id)` primary key error bubble out of `acceptInvite` (while rolling back `used_at`) the desired behavior when an existing member redeems an invite?
- Do callers validate uploaded avatar file types/bytes (for example rejecting SVG or HTML) and avoid returning `saveTeamAvatar`'s raw filesystem path `dest` in API responses?
