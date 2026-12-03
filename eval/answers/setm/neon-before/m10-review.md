Request changes: `store/giftcards.py` has 6 blocking bugs, including SQL injection in `find_cards`, a double-spend race in `redeem`, a leaked write transaction in `transfer`, unbounded SQL bind parameters in `balances`, and silent row loss plus non-atomic batch commits in `import_cards`.

### Blocking Bugs

1. **SQL injection via unparameterized `status` (`store/giftcards.py`, line 50)**
   - **Failure mode:** `find_cards` interpolates `status` (which comes from `?status=`) directly into the SQL query with an f-string (`AND status = '{status}'`). Passing `status="' OR '1'='1"` produces `WHERE owner = ? AND status = '' OR '1'='1' ORDER BY code`. Because `AND` binds tighter than `OR`, the `owner = ?` filter is bypassed and any signed-in user can dump every user's gift card codes and balances (or use `UNION SELECT` to read other tables).
   - **Minimal fix:** Bind `status` as a query parameter:
     ```python
     return conn.execute(
         "SELECT code, balance_cents FROM cards"
         " WHERE owner = ? AND status = ? ORDER BY code",
         (owner_email, status),
     ).fetchall()
     ```

2. **Double-spend / lost-update race across worker processes in `redeem` (`store/giftcards.py`, lines 13-21)**
   - **Failure mode:** With default `sqlite3` settings (`isolation_level=""`), the `SELECT` on line 13 does not start a transaction. Two worker processes redeeming the same card concurrently can both read `balance_cents = 1000` and `status = 'active'`, pass the check on line 17, compute `new_balance = 1000 - 800 = 200`, and both execute the unconditional `UPDATE cards SET balance_cents = 200 WHERE code = ?` on line 20. Both checkouts succeed and $16.00 is spent from a $10.00 card. Likewise, a card deactivated between lines 13 and 20 is still debited because line 20 does not recheck `status = 'active'` or `balance_cents >= amount_cents`.
   - **Minimal fix:** Perform the guard and decrement in a single atomic conditional `UPDATE` inside `with conn:` (note: `RETURNING` requires SQLite 3.35+; on older SQLite, execute the conditional `UPDATE` and read back the balance inside the same `with conn:` transaction):
     ```python
     with conn:
         rows = conn.execute(
             "UPDATE cards SET balance_cents = balance_cents - ?"
             " WHERE code = ? AND status = 'active' AND balance_cents >= ?"
             " RETURNING balance_cents",
             (amount_cents, code, amount_cents),
         ).fetchall()
     if rows:
         return rows[0][0]
     if conn.execute("SELECT 1 FROM cards WHERE code = ?", (code,)).fetchone() is None:
         raise KeyError(code)
     raise ValueError("card cannot cover this amount")
     ```

3. **Unrolled-back write transaction leaked on error in `transfer` (`store/giftcards.py`, lines 29-43)**
   - **Failure mode:** Line 29 executes an `UPDATE`, which implicitly starts a transaction and acquires a SQLite write lock (`RESERVED`) on the worker's long-lived connection. When `dst` is missing or inactive, line 42 raises `KeyError(dst)` without calling `conn.rollback()`. That causes two production failures:
     1. **Lost funds:** The uncommitted debit of `src` stays open on that worker's connection. The next unrelated `redeem`, `transfer`, or `import_cards` call on the same worker that commits will commit the aborted debit of `src` even though `dst` was never credited.
     2. **Cross-worker lock starvation:** While that connection stays idle or serves read-only requests, it holds the database write lock, causing writes in other worker processes to fail with `sqlite3.OperationalError: database is locked`.
   - **Minimal fix:** Wrap the two `UPDATE` statements in `with conn:` and remove the manual `conn.commit()`, so any exception automatically calls `conn.rollback()`:
     ```python
     with conn:
         cur = conn.execute(
             "UPDATE cards SET balance_cents = balance_cents - ?"
             " WHERE code = ? AND status = 'active' AND balance_cents >= ?",
             (amount_cents, src, amount_cents),
         )
         if cur.rowcount == 0:
             raise ValueError("source card cannot cover this amount")
         cur = conn.execute(
             "UPDATE cards SET balance_cents = balance_cents + ?"
             " WHERE code = ? AND status = 'active'",
             (amount_cents, dst),
         )
         if cur.rowcount == 0:
             raise KeyError(dst)
     ```
   - **Falsifiable test:** Call `transfer(conn, "C1", "MISSING", 300)` expecting `KeyError`, assert `not conn.in_transaction`, then execute a write on a second connection (and a separate commit on `conn`) and assert `C1`'s balance is unchanged.

4. **Unbounded `IN (...)` placeholders hit `SQLITE_MAX_VARIABLE_NUMBER` in `balances` (`store/giftcards.py`, lines 59-62)**
   - **Failure mode:** `balances` builds one `?` bind parameter per item in `codes` in a single statement. When `len(codes)` exceeds SQLite's `SQLITE_LIMIT_VARIABLE_NUMBER` (upstream default 999 in SQLite < 3.32, 32,766 in SQLite >= 3.32), `conn.execute` raises `sqlite3.OperationalError: too many SQL variables`. Duplicate entries in `codes` also count toward the limit.
   - **Minimal fix:** Deduplicate and chunk `codes` below the lowest standard limit (for example `BATCH` or 500):
     ```python
     unique = list(dict.fromkeys(codes))
     result: dict[str, int] = {}
     for start in range(0, len(unique), BATCH):
         chunk = unique[start : start + BATCH]
         marks = ",".join("?" for _ in chunk)
         rows = conn.execute(
             f"SELECT code, balance_cents FROM cards WHERE code IN ({marks})",
             chunk,
         )
         result.update(rows.fetchall())
     return result
     ```

5. **Silent data loss for trailing rows in `import_cards` (`store/giftcards.py`, line 69)**
   - **Failure mode:** `range(len(rows) // BATCH)` uses floor division, silently dropping the final `len(rows) % BATCH` rows whenever `len(rows)` is not an exact multiple of 100. For any batch smaller than 100 rows (1 to 99 cards), `len(rows) // 100 == 0`, so zero rows are inserted and `import_cards` returns `0` without raising. For 250 rows, only 200 are inserted and the last 50 are silently lost.
   - **Minimal fix:** Step by `BATCH`:
     ```python
     for start in range(0, len(rows), BATCH):
         chunk = rows[start : start + BATCH]
     ```

6. **Per-batch commits leave partial nightly imports committed on failure (`store/giftcards.py`, lines 69-77)**
   - **Failure mode:** Putting `with conn:` inside the `for` loop commits each 100-row chunk independently. If chunk 2 fails due to a duplicate `code`, malformed row, or transient `OperationalError: database is locked` from checkout traffic, chunks 0 and 1 remain permanently committed while the rest are skipped. Retrying the nightly file then fails immediately on chunk 0 with `sqlite3.IntegrityError: UNIQUE constraint failed: cards.code`.
   - **Minimal fix:** Wrap the entire import in one `with conn:` block (a single `conn.executemany(...)` already binds only 3 variables per row and does not hit `SQLITE_LIMIT_VARIABLE_NUMBER`), or if chunked commits are intentionally required to keep write-lock windows short for checkout workers, make retries idempotent (for example `INSERT INTO ... ON CONFLICT(code) DO NOTHING` while counting actual inserted rows).

### Minor Nits

- **Unused import (`store/giftcards.py`, line 3):** `import time` is unused.
- **Comparison with `None` (`store/giftcards.py`, line 14):** Use `if row is None:` instead of `if row == None:`.
- **Bearer codes echoed in exceptions (`store/giftcards.py`, lines 15, 42):** Gift card codes are bearer secrets; raising `KeyError(code)` / `KeyError(dst)` exposes raw card codes in tracebacks and logs if unhandled. Raise an error message that omits or redacts the code.
- **Misleading error and self-transfer in `transfer` (`store/giftcards.py`, lines 25-42):** When `dst` exists with `status != 'active'`, line 42 raises `KeyError(dst)` instead of a `ValueError` indicating an inactive destination card. Calling `transfer(conn, code, code, amount)` also runs two canceling updates instead of rejecting or short-circuiting `src == dst`.
- **`str` accepted by `balances` (`store/giftcards.py`, line 55):** Because `str` implements `Sequence[str]`, passing a single card code string like `balances(conn, "CARD1")` queries single-character codes `['C', 'A', 'R', 'D', '1']` and silently returns `{}`. Guard against `isinstance(codes, (str, bytes))`.
- **Unvalidated inputs (`store/giftcards.py`, lines 11, 27, 66-78):** `import_cards` does not reject negative `balance_cents` from the issuer file (and the table definition has no `CHECK (balance_cents >= 0)` constraint), and `amount_cents <= 0` accepts `bool` (`True == 1`).
- **Missing generic type parameters (`store/giftcards.py`, lines 46, 55, 66):** Annotate `list[tuple[str, int]]`, `dict[str, int]`, and `Sequence[tuple[str, str, int]]`.
- **Worker SQLite connection defaults (outside this file, from the PR description):** Default `sqlite3.connect` settings leave SQLite in rollback-journal mode (`journal_mode=DELETE`). With multiple worker processes mixing reads (`find_cards`, `balances`) and writes (`redeem`, `transfer`, `import_cards`), readers and writers block each other; enable `PRAGMA journal_mode=WAL` when each worker initializes its connection.
