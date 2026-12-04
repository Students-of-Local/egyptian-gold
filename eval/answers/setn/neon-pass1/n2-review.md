Request changes: 5 blocking bugs in `src/invites.ts`.

## Blocking bugs

### 1. Path traversal writes files outside the team's avatar directory (`src/invites.ts`, lines 71-73)

`path.join(AVATAR_ROOT, actor.teamId, fileName)` resolves `..` segments in the uploaded `fileName`. A `fileName` of `"../other-team/avatar.png"` overwrites another team's avatar, and `"../../../../tmp/x"` creates missing parent directories via `fs.mkdir` and writes outside `AVATAR_ROOT`.

Minimal fix:
```ts
  if (!fileName || fileName !== path.basename(fileName) || fileName === "." || fileName === ".." || fileName.includes("\\")) {
    throw new Error("invalid avatar file name");
  }
  const teamDir = path.resolve(AVATAR_ROOT, actor.teamId);
  const dest = path.resolve(teamDir, fileName);
  if (!dest.startsWith(`${teamDir}${path.sep}`)) {
    throw new Error("invalid avatar file name");
  }
  await fs.mkdir(teamDir, { recursive: true });
  await fs.writeFile(dest, bytes);
```

Test that fails today:
```ts
await expect(
  saveTeamAvatar({ id: "u1", teamId: "team-a", role: "admin" }, "../team-b/avatar.png", Buffer.from("png")),
).rejects.toThrow("invalid avatar file name");
```

### 2. `revokeInvite` deletes other teams' pending invites (`src/invites.ts`, line 50)

The `DELETE` query filters only by `email` and `used_at IS NULL`, with no `team_id` predicate. An admin of `team-a` calling `revokeInvite` for `"alice@example.com"` deletes pending invites for `"alice@example.com"` created by `team-b`.

Minimal fix:
```ts
  await db.query(
    "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
    [actor.teamId, email.trim().toLowerCase()],
  );
```

Test that fails today:
```ts
await createInvite(db, { id: "u1", teamId: "team-a", role: "admin" }, "alice@example.com", "member");
await createInvite(db, { id: "u2", teamId: "team-b", role: "admin" }, "alice@example.com", "member");
await revokeInvite(db, { id: "u1", teamId: "team-a", role: "admin" }, "alice@example.com");
const teamBInvites = await listInvites(db, { id: "u2", teamId: "team-b", role: "admin" }, 1, "created_at");
expect(teamBInvites).toHaveLength(1);
```

### 3. Secret invite token logged on mail failure (`src/invites.ts`, line 31)

When `sendMail` throws, `log.error` interpolates `${token}` into the log line. Because the token is a live join credential for `actor.teamId` (including for `"admin"` invites), anyone with log access can redeem it with `acceptInvite`.

Minimal fix:
```ts
    log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
```

Test that fails today:
```ts
mockSendMail.mockRejectedValueOnce(new Error("smtp down"));
await expect(
  createInvite(db, { id: "u1", teamId: "team-a", role: "admin" }, "a@example.com", "admin"),
).rejects.toThrow();
const [{ token }] = await db.query("SELECT token FROM invites WHERE team_id = $1", ["team-a"]);
expect(logErrorSpy.mock.calls.flat().join("\n")).not.toContain(token);
```

### 4. Invites expire in about 10 minutes instead of 7 days (`src/invites.ts`, lines 9 and 26)

`INVITE_TTL` is `7 * 24 * 60 * 60` (`604800`, in seconds), while `Date.now()` and `invites.expires_at` are in epoch milliseconds. Line 26 stores `Date.now() + 604800`, so `acceptInvite` at line 58 rejects every invite after 604.8 seconds.

Minimal fix:
```ts
const INVITE_TTL = 7 * 24 * 60 * 60 * 1000; // seven days in ms
```

Test that fails today:
```ts
const now = Date.now();
vi.spyOn(Date, "now").mockReturnValueOnce(now).mockReturnValueOnce(now + 15 * 60 * 1000);
const token = await createInvite(db, { id: "u1", teamId: "team-a", role: "admin" }, "a@example.com", "member");
await expect(acceptInvite(db, token, "u2")).resolves.toEqual({ teamId: "team-a", role: "member" });
```

### 5. Failed `sendMail` leaves an active invite in the database (`src/invites.ts`, lines 24-33)

Line 24 commits the `INSERT INTO invites` before calling `sendMail`. If `sendMail` throws, `createInvite` throws without returning the token or deleting the row, leaving an active (`used_at IS NULL`) invite in `invites` that still appears in `listInvites`.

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

Test that fails today:
```ts
mockSendMail.mockRejectedValueOnce(new Error("smtp down"));
const admin = { id: "u1", teamId: "team-a", role: "admin" as const };
await expect(createInvite(db, admin, "a@example.com", "member")).rejects.toThrow();
await expect(listInvites(db, admin, 1, "created_at")).resolves.toEqual([]);
```

## Minor nits

- Line 3: Remove the unused `import os from "node:os"` import.
- Lines 21, 39, 49, 69: Use `!==` instead of `!=` when checking `actor.role`.
- Line 43: Guard `page` with `Number.isFinite(page)` so a `NaN` or `Infinity` page does not pass an invalid `OFFSET` to Postgres.
- Lines 11 and 29: Read `AVATAR_ROOT` and the `https://teamapp.example/join/` base URL from configuration instead of hardcoding them.

## Verify

Only the pasted `src/invites.ts` diff was reviewed; callers, handlers, and tests were not included.

- Should `acceptInvite` verify that the accepting user's email matches `invites.email`, or are invite links intended to be transferable bearer tokens?
- Do callers validate `email` format and runtime `role` values (`"member" | "admin"`) before invoking `createInvite`?
- Do callers or the avatar-serving handler validate uploaded image content types and headers so uploaded HTML or SVG is not served inline?
- Is propagating a raw Postgres unique-constraint error acceptable when an existing member calls `acceptInvite`, or should that return a domain error?
