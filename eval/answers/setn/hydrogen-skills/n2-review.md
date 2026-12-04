Request changes: there are 4 blocking bugs in `src/invites.ts`.

## Blocking bugs

1. **`src/invites.ts:9` (used at `src/invites.ts:26`): `INVITE_TTL` is in seconds instead of milliseconds.**
   `Date.now()` and `invites.expires_at` are in epoch milliseconds, so adding `7 * 24 * 60 * 60` (`604800`) makes invites expire after 10 minutes and 4.8 seconds instead of 7 days, causing `acceptInvite` at line 58 (`expires_at > $1`) to reject them.

   Minimal fix:
   ```ts
   const INVITE_TTL = 7 * 24 * 60 * 60 * 1000; // seven days in ms
   ```

   Failing test:
   ```ts
   // Mock Date.now() to 1_700_000_000_000 and call createInvite(db, admin, "a@b.com", "member").
   // Assert the 5th query param is 1_700_000_000_000 + 7 * 24 * 60 * 60 * 1000 (currently 1_700_000_604_800).
   ```

2. **`src/invites.ts:31`: Secret invite `token` is written to `log.error` and left active in `invites` when `sendMail` fails.**
   If `sendMail` throws at line 29, line 31 logs the plaintext join `token`, and line 32 throws without deleting the already-committed row from lines 24 to 27, leaving a live token in both the logs and the database.

   Minimal fix:
   ```ts
   } catch (err) {
     log.error(`invite mail for team ${actor.teamId} failed: ${String(err)}`);
     await db.query("DELETE FROM invites WHERE token = $1", [token]).catch(() => {});
     throw new Error(`could not send the invite for team ${actor.teamId}`);
   }
   ```

   Failing test:
   ```ts
   // Stub sendMail to reject, spy on log.error, and call createInvite(db, admin, "a@b.com", "member").
   // Assert createInvite rejects, log.error is not called with the generated token, and 0 rows remain in invites for "a@b.com".
   ```

3. **`src/invites.ts:50`: `revokeInvite` deletes pending invites across all teams.**
   The `DELETE` filters only by `email = $1 AND used_at IS NULL` without `team_id`, so an admin of one team calling `revokeInvite` deletes another team's pending invites for that email address.

   Minimal fix:
   ```ts
   await db.query(
     "DELETE FROM invites WHERE team_id = $1 AND email = $2 AND used_at IS NULL",
     [actor.teamId, email.trim().toLowerCase()],
   );
   ```

   Failing test:
   ```ts
   // Seed pending invites for "u@example.com" in "team-a" and "team-b".
   // Call revokeInvite(db, { id: "1", teamId: "team-a", role: "admin" }, "u@example.com").
   // Assert the pending invite for "team-b" still exists (currently deleted).
   ```

4. **`src/invites.ts:71`: Path traversal in `saveTeamAvatar` via unsanitized `fileName`.**
   Passing `fileName` such as `"../other-team/avatar.png"` or `"../../etc/cron.d/job"` to `path.join(AVATAR_ROOT, actor.teamId, fileName)` writes outside the team's directory (and outside `AVATAR_ROOT`), while `""` or `"."` causes `fs.writeFile` at line 73 to fail with `EISDIR`.

   Minimal fix:
   ```ts
   const teamDir = path.resolve(AVATAR_ROOT, actor.teamId);
   const dest = path.resolve(teamDir, fileName);
   if (fileName !== path.basename(fileName) || !dest.startsWith(teamDir + path.sep)) {
     throw new Error("invalid avatar file name");
   }
   await fs.mkdir(teamDir, { recursive: true });
   await fs.writeFile(dest, bytes);
   return dest;
   ```

   Failing test:
   ```ts
   // Call saveTeamAvatar({ id: "1", teamId: "team-a", role: "admin" }, "../team-b/avatar.png", Buffer.from("x")).
   // Assert it rejects and does not create /var/lib/teamapp/avatars/team-b/avatar.png.
   ```

## Nits

- `src/invites.ts:3`: `os` is imported and never used.
- `src/invites.ts:21,39,49,69`: Use strict `!==` instead of `!=` when checking `actor.role`.
- `src/invites.ts:43`: `page` values of `NaN` or `Infinity` produce `OFFSET NaN` / `OFFSET Infinity`; guard with `Number.isFinite(page)`.

## Verify

- Do callers validate `page`, `email`, and `role` at runtime before passing them into `listInvites` and `createInvite`?
- Should `acceptInvite` verify that the accepting `userId` owns the email address on the `invites` row, or are invite tokens intentionally bearer links?
- Is `actor.teamId` from the session guaranteed not to contain path separators or `..`, and do callers treat the return value of `saveTeamAvatar` as internal only rather than exposing the server path in an HTTP response?
