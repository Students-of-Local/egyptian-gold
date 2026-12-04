**Verdict: request changes. There are 4 blocking bugs.**

## Blocking, ranked by damage

### 1. Revoking an invite deletes other teams' invites (line 50)
The `DELETE` filters by email only. When an admin of team A revokes `bob@x.com`, Bob's pending invites from every other team are deleted too.

```ts
await db.query(
  "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
  [actor.teamId, email.trim().toLowerCase()],
);
```

### 2. The uploaded file name allows path traversal (line 71)
`path.join` resolves `..`. A `fileName` of `../<otherTeamId>/logo.png` overwrites another team's avatar. More `../` segments reach any path the service account can write.

Add this before line 71:

```ts
if (fileName !== path.basename(fileName) || fileName === "." || fileName === "..") {
  throw new Error("the avatar file name must be a plain name without folders");
}
```

### 3. Invites expire after about 10 minutes, not 7 days (lines 9 and 26)
`INVITE_TTL` is 604,800 **seconds**, but line 26 adds it to `Date.now()`, which is in milliseconds. The invite lasts 604.8 seconds, so anyone who opens the email later gets "this invite is not valid".

```ts
const INVITE_TTL = 7 * 24 * 60 * 60 * 1000; // seven days in ms
```

### 4. The join token is written to the log (line 31)
When `sendMail` fails, the log gets a live token for an invite row that stays in the database. Anyone who can read the logs can use it to join the team with the invited role, including `admin`.

```ts
log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
```

## Tests that should fail today
These assume Vitest and a test file in `test/`. I traced them against the diff but have not run them.

```ts
import fs from "node:fs/promises";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "../src/db";
import { createInvite, revokeInvite, saveTeamAvatar, type Actor } from "../src/invites";
import { log } from "../src/log";
import { sendMail } from "../src/mail";

vi.mock("../src/mail", () => ({ sendMail: vi.fn() }));
vi.mock("../src/log", () => ({ log: { error: vi.fn() } }));
vi.mock("node:fs/promises", () => ({ default: { mkdir: vi.fn(), writeFile: vi.fn() } }));

const admin: Actor = { id: "u1", teamId: "team-a", role: "admin" };
const fakeDb = () => {
  const query = vi.fn(async (_sql: string, _params: unknown[]) => []);
  return { query, db: { query } as unknown as Db };
};

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => { vi.restoreAllMocks(); });

test("revoke is limited to the actor's team", async () => {
  const { db, query } = fakeDb();
  await revokeInvite(db, admin, "bob@x.com");
  const [sql, params] = query.mock.calls[0];
  expect(sql).toMatch(/team_id = \$1/);
  expect(params).toEqual(["team-a", "bob@x.com"]);
});

test("avatar name cannot leave the team folder", async () => {
  await expect(saveTeamAvatar(admin, "../team-b/logo.png", Buffer.from("x")))
    .rejects.toThrow("plain name");
  expect(fs.writeFile).not.toHaveBeenCalled();
});

test("invite lasts seven days", async () => {
  vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  const { db, query } = fakeDb();
  await createInvite(db, admin, "bob@x.com", "member");
  expect(query.mock.calls[0][1][4]).toBe(1_000_000 + 604_800_000);
});

test("a mail failure does not log the token", async () => {
  vi.mocked(sendMail).mockRejectedValueOnce(new Error("smtp down"));
  const { db, query } = fakeDb();
  await expect(createInvite(db, admin, "bob@x.com", "member")).rejects.toThrow("could not send");
  const token = String(query.mock.calls[0][1][0]);
  expect(log.error).toHaveBeenCalledOnce();
  expect(String(vi.mocked(log.error).mock.calls[0][0])).not.toContain(token);
});
```

The revoke test only inspects the SQL. If you have a Postgres test setup, a better test creates invites for one email in two teams, revokes from one, and checks that the other remains.

## Nits
- Line 3: `os` is imported but never used.
- Line 43: a `page` of `NaN` passes through `Math.max` and becomes the `OFFSET`; default it to 1.
- Line 32: a failed send leaves a pending invite row that nobody received; consider deleting it in the `catch`.
- Line 62: an existing member accepting an invite hits the primary key and gets a raw database error (the rollback keeps the invite unused); return a clear message.

## Verify (depends on code not shown)
- Does the route check `role` at runtime against `member` and `admin`? The TypeScript type does not validate request data.
- Does `acceptInvite` always get `userId` from the session? Should that user's email also have to match the invited address, or may anyone holding the link join?
- Can errors from `sendMail` include the message body? If so, `String(err)` on line 31 would still log the token.
- How are avatars served? If they are served from your app's origin, check the file content and type so an uploaded HTML or SVG file cannot run script.
