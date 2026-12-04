This PR has 4 blocking bugs in `src/invites.ts` (wrong TTL units, plaintext invite token logging, cross-tenant invite deletion, and path traversal in avatar uploads) and should not merge until they are fixed.

### Blocking bugs

1. **Invite TTL is in seconds instead of milliseconds (line 9, used at line 26)**
   - **Failure mode:** `INVITE_TTL` is `7 * 24 * 60 * 60` (`604800`), which is seconds, while `Date.now()` and `invites.expires_at` are in epoch milliseconds. `Date.now() + INVITE_TTL` makes every invite expire after 10 minutes and 4.8 seconds instead of 7 days, so `acceptInvite` rejects valid invites shortly after they are sent.
   - **Minimal fix:**
     ```ts
     const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // seven days
     ```
     and use `Date.now() + INVITE_TTL_MS` on line 26.

2. **Live bearer invite token is logged in plaintext (line 31)**
   - **Failure mode:** `log.error` prints the raw `token` when `sendMail` throws. Because the `INSERT` on lines 24-27 has already committed and is not removed in the `catch` block, that token remains valid in `invites`. Since `acceptInvite` redeems any valid token for any `userId`, anyone with access to application logs can claim the invite and join the team with the invited role (including `"admin"`).
   - **Minimal fix:** Remove `token` from the log message (and clean up the row if mail delivery fails before send, or keep logs free of secrets):
     ```ts
     log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
     ```

3. **Cross-tenant deletion in `revokeInvite` (line 50)**
   - **Failure mode:** `DELETE FROM invites WHERE email = $1 AND used_at IS NULL` omits `team_id`. An admin of Team A calling `revokeInvite` for `alice@example.com` deletes all pending invites sent to `alice@example.com` by every other team in the database.
   - **Minimal fix:** Scope the `DELETE` to `actor.teamId`:
     ```ts
     await db.query(
       "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
       [actor.teamId, email.trim().toLowerCase()],
     );
     ```

4. **Path traversal in `saveTeamAvatar` (line 71)**
   - **Failure mode:** `path.join(AVATAR_ROOT, actor.teamId, fileName)` joins an untrusted upload `fileName` directly into the filesystem path, followed by `fs.mkdir(..., { recursive: true })` and `fs.writeFile`. A team admin can pass `fileName = "../other-team/avatar.png"` to overwrite another team's avatar, or `"../../../../..."` to write up to 2 MB to any path writable by the service user. Passing `""` or `"."` also resolves to a directory and fails on `writeFile`.
   - **Minimal fix:** Reject path separators and dot segments, and verify the resolved path stays inside the team's directory:
     ```ts
     const baseName = path.basename(fileName);
     if (!baseName || baseName === "." || baseName === ".." || baseName !== fileName || fileName.includes("\0")) {
       throw new Error("invalid avatar file name");
     }
     const rootDir = path.resolve(AVATAR_ROOT);
     const teamDir = path.resolve(rootDir, actor.teamId);
     const dest = path.resolve(teamDir, baseName);
     if (!teamDir.startsWith(rootDir + path.sep) || !dest.startsWith(teamDir + path.sep)) {
       throw new Error("invalid avatar path");
     }
     ```

### Minor nits

- **Unused import (line 3):** `import os from "node:os";` is unused and will fail strict TypeScript (`noUnusedLocals`) or lint checks.
- **Loose inequality (lines 21, 39, 49, 69):** Uses `actor.role != "admin"` instead of `!==`, inconsistent with `===` on lines 40 and 61.
- **Orphaned invite on mail failure and hardcoded config (lines 11, 24-33):** If `sendMail` fails, `createInvite` throws while leaving the committed invite row active in Postgres. Also consider validating non-empty/well-formed `email`, and making `AVATAR_ROOT` and `https://teamapp.example` configurable instead of hardcoded.
- **Non-finite `page` and non-deterministic pagination in `listInvites` (lines 40-44):** If `page` is `NaN` or `Infinity` (for example from `Number(req.query.page)`), `(Math.max(1, Math.floor(page)) - 1) * PAGE_SIZE` evaluates to `NaN` or `Infinity` and fails Postgres `OFFSET $3`. Guard with `Number.isFinite(page)` and add a unique tie-breaker (such as `, token ASC`) to `ORDER BY` so pages do not shift on equal timestamps or emails.
- **Unhandled duplicate-member error in `acceptInvite` (line 62):** If `userId` is already in `members` for that `team_id`, the `INSERT` hits the primary key constraint; `db.tx` rolls back cleanly so the invite is not burned, but a raw Postgres error surfaces instead of a domain error.
- **Avatar content validation and bearer-token semantics (lines 54-65, 68-74):** `saveTeamAvatar` does not validate file type or magic bytes (which matters if avatars are served directly, e.g., `.svg` or `.html`), and `acceptInvite` does not check that the accepting user's email matches `invites.email`. Confirm whether bearer-link redemption is intended and how avatar files are served (neither the HTTP layer nor static serving code was included in the diff).
