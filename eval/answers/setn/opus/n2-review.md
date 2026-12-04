# Review: team invites and avatars (`src/invites.ts`)

I found four blocking bugs. Two are security holes: revoking invites ignores the team (line 50), and the avatar upload lets a file name escape its folder (line 71). The other two are a broken invite lifetime and invite tokens written to the logs. Line numbers refer to the new file, which has 75 lines.

## Blocking

### 1. Invites expire after about 10 minutes, not 7 days (lines 9 and 26)

`INVITE_TTL` is `7*24*60*60` = 604,800, which is a number of **seconds**. Line 26 adds it to `Date.now()`, which is in **milliseconds**, and the result goes into `expires_at`, which the schema says is epoch milliseconds. So every invite expires about 604.8 seconds (roughly 10 minutes) after it is created. Anyone who opens the email later gets "this invite is not valid".

**Fix:**
```ts
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // seven days in ms
```
**Test that fails today:** create an invite, move the clock forward one hour (`vi.setSystemTime(Date.now() + 3_600_000)` or a fake `Date.now`), call `acceptInvite`, and expect it to succeed. Today it throws.

### 2. `revokeInvite` deletes other teams' invites (line 50)

```sql
DELETE FROM invites WHERE email = $1 AND used_at IS NULL
```
The query never filters on team. Any team admin can delete every pending invite that **any** team sent to an address. Because "admin" only means admin of your own team, anyone who creates a team can do this. That is a cross-team authorization bug.

**Fix:**
```ts
await db.query(
  "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
  [actor.teamId, email.trim().toLowerCase()],
);
```
**Test:** team A and team B each invite `x@example.com`. An admin of team A calls `revokeInvite(db, adminA, "x@example.com")`. Team B's invite must still exist. Today it is deleted.

### 3. Path traversal in `saveTeamAvatar` (line 71)

`fileName` is the name the client sent with the upload. `path.join(AVATAR_ROOT, actor.teamId, "../../../../etc/cron.d/x")` resolves to `/etc/cron.d/x`. A file name like `"../other-team-id/logo.png"` overwrites another team's avatar. Either way the attacker gets an arbitrary file write, limited only by the service's filesystem permissions. Line 72 (`mkdir -p`) also creates whatever folders the attacker's path needs.

**Fix:** don't use the client's file name for the path. Use a fixed name, and pick the extension from a short allowlist after checking the file's type:
```ts
const dest = path.join(AVATAR_ROOT, actor.teamId, "avatar");
```
If you need to keep a name, take `path.basename(fileName)`, reject `""`, `.` and `..`, and also check that `path.resolve(dest).startsWith(path.resolve(AVATAR_ROOT, actor.teamId) + path.sep)`.

**Test:** `saveTeamAvatar(admin, "../../escape.png", buf)` must either throw or return a path inside `AVATAR_ROOT/<teamId>/`. Today it returns `/var/lib/teamapp/escape.png`.

### 4. Invite token written to the logs, and the invite stays valid after a failed send (lines 31–32)

The token is a bearer credential: anyone who has it can join the team with the invite's role, including `admin`. Line 31 writes it to the error log, so anyone who can read the logs can join. The function also throws, so the caller sees "could not send", but the row inserted at line 24 is still a working invite.

**Fix:** remove the token from the log message, and delete the row before rethrowing:
```ts
} catch (err) {
  await db.query("DELETE FROM invites WHERE token = $1", [token]);
  log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
  throw new Error(`could not send the invite for team ${actor.teamId}`);
}
```
**Test:** make `sendMail` reject. Then assert that the log output does not contain the token, and that `acceptInvite(db, token, "u1")` throws.

## Should fix (not blocking)

- **Line 62: accepting when the user is already a member.** The `INSERT` hits the `(team_id, user_id)` primary key, the transaction rolls back, and the caller gets a raw unique-violation error (likely a 500). The invite then stays unused. If you want to stop that, add `ON CONFLICT (team_id, user_id) DO NOTHING`, or catch the error and return "already a member". If you want an invite to upgrade the member's role instead, use `DO UPDATE SET role = EXCLUDED.role`.
- **Line 43: `page` that is NaN or Infinity.** `Math.max(1, NaN)` is `NaN`, so OFFSET becomes `NaN`, Postgres rejects it, and the request returns a 500. Check `Number.isFinite(page)` first, or default to page 1.
- **Line 40: `ORDER BY email` has no tie-breaker.** The same address can have several invites, so rows can repeat or go missing between pages. Use `email ASC, token ASC`. (Inserting `order` into the SQL string is safe here because it only ever takes one of two fixed values.)
- **Line 20: `role` and `email` are only checked by TypeScript.** If they come from a request body, check at runtime that `role` is `"member"` or `"admin"` and that the email is roughly valid.
- **Line 70: no content-type check on avatars.** If avatars are served from the app's own domain, an uploaded HTML or SVG file can run scripts in users' browsers (stored XSS). Check the image's magic bytes and serve it with a fixed `Content-Type` and `X-Content-Type-Options: nosniff`.
- **Line 74:** returns the server's filesystem path. A public URL or key is probably better.
- **Line 54:** `acceptInvite` doesn't check that the signed-in user's email matches the invited address. That's fine if a link that works for whoever holds it is the intended design; please confirm.

## Nits

- Line 3: `os` is imported but never used.
- Lines 21, 39, 49, 69: use `!==` instead of `!=`.
- Line 9: put the unit in the name (`INVITE_TTL_MS`), which would have prevented bug #1.
- Re-inviting the same address creates a second live invite. Consider revoking older pending invites for the same team and address when creating a new one.

## Looks correct

The single-use check in `acceptInvite` (lines 57–61) is sound. The conditional `UPDATE … WHERE used_at IS NULL … RETURNING` is atomic in Postgres, so two people accepting at the same moment can't both succeed. And `db.tx` rolls back the "used" mark if the member insert fails.
