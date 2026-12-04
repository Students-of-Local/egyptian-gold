**Request changes: there are 4 blocking bugs.** I reviewed the diff as pasted and did not run the code or the tests below.

## Blocking

### 1. Line 71: an uploaded file name can write outside the team's folder
`path.join` resolves `..` segments, and `fileName` comes from the uploader. An admin of team A can send `../team-b/logo.png` to overwrite team B's avatar. With enough `../`, they can write any file the service account has permission to write, possibly including application code or config.

Fix (before line 71):
```ts
if (!fileName || fileName === "." || fileName === ".." || fileName !== path.basename(fileName)) {
  throw new Error("invalid file name");
}
```
Better still, if callers don't depend on the original name, generate it on the server.

### 2. Line 50: revoking deletes other teams' invites
The `DELETE` filters by email but not by team. If teams A and B have both invited `sam@example.com`, an admin of A who revokes it also silently cancels B's invite. Any admin can do this to any address.

Fix:
```ts
await db.query("DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
  [actor.teamId, email.trim().toLowerCase()]);
```

### 3. Lines 9 and 26: invites expire after about 10 minutes, not 7 days
`INVITE_TTL` is 604,800 **seconds**, but it is added to `Date.now()`, which is in milliseconds. That gives 604.8 seconds, so anyone who opens the email later gets "this invite is not valid".

Fix (line 9):
```ts
const INVITE_TTL = 7 * 24 * 60 * 60 * 1000;
```

### 4. Line 31: a live invite token is written to the logs
When `sendMail` fails, the row inserted at line 24 stays valid, and its token goes into the error log. `acceptInvite` only needs the token and a user ID, so anyone who can read the logs can join that team with the invited role, including `admin`.

Fix:
```ts
log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
```
Also check that your mailer's errors don't echo the message body, since `String(err)` would then leak the link too.

## Tests that fail on the current code
These assume Vitest.
```ts
import fs from "node:fs/promises";
import { expect, test, vi } from "vitest";
import { createInvite, revokeInvite, saveTeamAvatar, type Actor } from "./invites";
import { log } from "./log";
import { sendMail } from "./mail";

vi.mock("./mail", () => ({ sendMail: vi.fn() }));
vi.mock("./log", () => ({ log: { error: vi.fn() } }));
vi.mock("node:fs/promises", () => ({ default: { mkdir: vi.fn(), writeFile: vi.fn() } }));

const admin: Actor = { id: "u1", teamId: "team-a", role: "admin" };
const fakeDb = () => ({ query: vi.fn().mockResolvedValue([]), tx: vi.fn() });

test("avatar name cannot leave the team folder", async () => {
  await expect(saveTeamAvatar(admin, "../team-b/logo.png", Buffer.from("x"))).rejects.toThrow();
  expect(fs.writeFile).not.toHaveBeenCalled();
});

test("revoke is scoped to the actor's team", async () => {
  const db = fakeDb();
  await revokeInvite(db as any, admin, "sam@example.com");
  expect(db.query.mock.calls[0][1]).toContain("team-a");
});

test("invite lasts seven days", async () => {
  vi.spyOn(Date, "now").mockReturnValue(1_000);
  const db = fakeDb();
  await createInvite(db as any, admin, "sam@example.com", "member");
  expect(db.query.mock.calls[0][1][4]).toBe(1_000 + 604_800_000);
});

test("token is not logged when mail fails", async () => {
  vi.mocked(sendMail).mockRejectedValueOnce(new Error("smtp down"));
  const db = fakeDb();
  await expect(createInvite(db as any, admin, "sam@example.com", "member")).rejects.toThrow();
  const token = db.query.mock.calls[0][1][0];
  expect(String(vi.mocked(log.error).mock.calls[0][0])).not.toContain(token);
});
```

## Worth confirming before merge
These could become blocking, depending on code outside this diff.
- **Invite not tied to the email (lines 54–62):** whoever holds the link can join. If only the invited person should be able to, compare the invite's `email` with the user's verified email.
- **Avatar content (lines 68–73):** nothing checks that the bytes are an image. If these files are served from your app's origin, an uploaded HTML or SVG file could run script there.
- **Role input (line 20):** `Actor["role"]` is only checked at compile time. Make sure the route validates `role`.

## Minor nits
- **Line 3:** `os` is imported but unused.
- **Lines 21, 39, 49, 69:** use `!==` instead of `!=`.
- **Line 23:** there is no email format or empty-string check.
- **Lines 28–32:** a failed send leaves a pending row, which shows in the admin list. Delete it, or keep it deliberately and offer a resend.
- **Line 40:** neither sort order is unique, so rows with ties can repeat or be skipped across pages. Add `, token` as a tiebreaker.
- **Line 43:** a `page` of `NaN` stays `NaN` through `Math.floor` and `Math.max`, so the query gets an invalid offset.
- **Line 62:** an existing member who accepts hits the primary key. The transaction correctly rolls back, but they see a raw database error. Handle it, and decide whether an invite should ever change a member's role.

Two things look right: `ORDER BY` only interpolates one of two fixed strings, and the conditional `UPDATE ... RETURNING` stops two concurrent requests from both using one invite.
