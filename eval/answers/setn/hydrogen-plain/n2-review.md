Request changes: `src/invites.ts` has 5 blocking bugs (cross-tenant invite deletion, avatar path traversal, wrong TTL units, orphaned and logged tokens on mail failure, and a `NaN`/`Infinity` pagination crash) along with 6 minor nits.

### Blocking Bugs

1. **Line 50 (`revokeInvite`): Missing `team_id` filter allows cross-tenant invite deletion**
   - **Failure mode:** The query deletes from `invites` matching `email = $1 AND used_at IS NULL` without scoping to `actor.teamId`. An admin of Team A calling `revokeInvite(db, adminA, "alice@example.com")` deletes pending invites sent to `alice@example.com` by Team B and every other team.
   - **Minimal fix:**
     ```ts
     await db.query(
       "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
       [actor.teamId, email.trim().toLowerCase()],
     );
     ```

2. **Line 71 (`saveTeamAvatar`): Path traversal and directory-target write via unsanitized `fileName`**
   - **Failure mode:** `path.join(AVATAR_ROOT, actor.teamId, fileName)` resolves `..` segments in `fileName` (and unvalidated `actor.teamId`). Passing `fileName` as `"../other-team/logo.png"` or `"../../../tmp/pwn"` lets an admin create parent directories (line 72) and write up to 2 MB (line 70) outside `AVATAR_ROOT/<teamId>`, overwriting other teams' avatars or arbitrary writable files. Passing `""` or `"."` resolves `dest` to the team directory itself, causing `fs.writeFile` on line 73 to fail with `EISDIR`.
   - **Minimal fix:**
     ```ts
     const root = path.resolve(AVATAR_ROOT);
     const teamDir = path.resolve(root, actor.teamId);
     if (!teamDir.startsWith(root + path.sep)) {
       throw new Error("invalid team id");
     }
     const baseName = path.basename(fileName);
     if (!baseName || baseName === "." || baseName === ".." || baseName !== fileName) {
       throw new Error("invalid avatar file name");
     }
     const dest = path.resolve(teamDir, baseName);
     if (!dest.startsWith(teamDir + path.sep)) {
       throw new Error("invalid avatar path");
     }
     ```

3. **Lines 9 and 26 (`INVITE_TTL` / `createInvite`): TTL is in seconds while `expires_at` is in milliseconds**
   - **Failure mode:** `INVITE_TTL` is `7 * 24 * 60 * 60` (`604800`), which is 7 days in seconds. Line 26 adds it to `Date.now()` (epoch milliseconds) for `expires_at` (`BIGINT` in epoch milliseconds), so every invite expires after 604.8 seconds (about 10 minutes) and `acceptInvite` rejects valid links with `"this invite is not valid"`.
   - **Minimal fix (line 9):**
     ```ts
     const INVITE_TTL = 7 * 24 * 60 * 60 * 1000; // seven days in ms
     ```

4. **Lines 24-33 (`createInvite`): Failed `sendMail` leaves an active invite in Postgres and logs the secret `token`**
   - **Failure mode:** The `INSERT INTO invites` (lines 24-27) commits before `sendMail` (line 29) runs. When `sendMail` throws, line 31 logs the plaintext `token` (`token ${token}`) and line 32 throws an error telling the caller the invite failed, yet the invite row stays active in `invites`. Because `acceptInvite` only requires `token` and a `userId` (line 58), anyone with read access to the error logs can redeem the leaked token to join `actor.teamId` with the invited role (including `"admin"`), and retrying creates duplicate active invites.
   - **Minimal fix:** Roll back (or delete by `token`) when `sendMail` fails, and omit `token` from the error log:
     ```ts
     await db.tx(async (tx) => {
       await tx.query(
         "INSERT INTO invites (token, team_id, email, role, expires_at) VALUES ($1, $2, $3, $4, $5)",
         [token, actor.teamId, address, role, Date.now() + INVITE_TTL],
       );
       try {
         await sendMail(address, "You are invited", `Join here: https://teamapp.example/join/${token}`);
       } catch (err) {
         log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
         throw new Error(`could not send the invite for team ${actor.teamId}`);
       }
     });
     ```

5. **Line 43 (`listInvites`): `NaN` or `Infinity` `page` produces an invalid SQL `OFFSET`**
   - **Failure mode:** `Math.max(1, Math.floor(NaN))` returns `NaN` (and `Math.max(1, Math.floor(Infinity))` returns `Infinity`). Passing `NaN` or `Infinity` for `OFFSET $3` causes Postgres to reject the query (for example if a caller passes `Number(req.query.page)` on `?page=abc`).
   - **Minimal fix:**
     ```ts
     const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
     return db.query(
       `SELECT email, role, expires_at, used_at FROM invites WHERE team_id = $1 ORDER BY ${order} LIMIT $2 OFFSET $3`,
       [actor.teamId, PAGE_SIZE, (safePage - 1) * PAGE_SIZE],
     );
     ```

### Minor Nits

- **Line 3:** `import os from "node:os";` is unused and will fail compilation if `noUnusedLocals` is enabled.
- **Lines 21, 39, 49, 69:** Uses loose inequality `actor.role != "admin"` instead of `!==`, inconsistent with `===` on lines 40 and 61.
- **Line 62 (`acceptInvite`):** Inserting when `(rows[0].team_id, userId)` is already in `members` fails on the `PRIMARY KEY (team_id, user_id)` constraint with a raw Postgres error instead of handling conflict or returning a clear domain error. Also confirm whether `acceptInvite` intentionally acts as a bearer token without checking that the accepting user owns `invites.email`.
- **Lines 68-75 (`saveTeamAvatar`):** There is no content/extension check (uploading `.svg` or `.html` can lead to stored XSS if served inline from the same origin), `fs.writeFile` writes directly without atomic temp-file rename, and `AVATAR_ROOT` (line 11) is hardcoded rather than configurable.
- **Line 20 (`createInvite`):** `email` is trimmed and lowercased on line 23 without basic format validation.
- **Line 40 (`listInvites`):** Unrecognized `sort` values silently fall back to `"created_at DESC"` instead of rejecting invalid values.
