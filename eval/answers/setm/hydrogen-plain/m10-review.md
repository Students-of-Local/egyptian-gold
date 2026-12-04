Do not merge this PR: `store/giftcards.py` has 4 blocking bugs across concurrency, transaction cleanup, SQL injection, and batching.

### Blocking Bugs

**1. Double-spend / lost-update race in `redeem` (lines 13-21)**
- **Failure mode:** With default `sqlite3` settings (`isolation_level=""`), the `SELECT` at line 13 runs outside a write transaction and acquires no write lock. Two worker processes calling `redeem(conn, "CARD1", 600)` concurrently when `balance_cents` is `1000` can both read `balance = 1000` at line 13, both compute `new_balance = 400` at line 19, and both execute the unconditional `UPDATE` at line 20. Both requests succeed (1200 cents spent on a 1000-cent card) and the final balance is `400`. Similarly, if another process deactivates the card between lines 13 and 20, line 20 still updates the balance.
- **Minimal fix:** Acquire a write lock up front with `BEGIN IMMEDIATE` and manage commit/rollback with `with conn:` (or use a single conditional `UPDATE ... WHERE code = ? AND status = 'active' AND balance_cents >= ?`):
```python
    conn.execute("BEGIN IMMEDIATE")
    with conn:
        row = conn.execute(
            "SELECT balance_cents, status FROM cards WHERE code = ?", (code,)
        ).fetchone()
        if row is None:
            raise KeyError(code)
        balance, status = row
        if status != "active" or balance < amount_cents:
            raise ValueError("card cannot cover this amount")
        new_balance = balance - amount_cents
        conn.execute(
            "UPDATE cards SET balance_cents = ? WHERE code = ?", (new_balance, code)
        )
    return new_balance
```

**2. Uncommitted transaction leak in `transfer` when `dst` fails (lines 29-43, specifically line 42)**
- **Failure mode:** The `UPDATE` at line 29 implicitly begins a transaction and takes a `RESERVED` write lock on the worker's long-lived `conn`. When `dst` is missing or inactive (`cur.rowcount == 0` at line 41), line 42 raises `KeyError(dst)` without calling `conn.rollback()`. Because the worker reuses `conn` on subsequent requests:
  1. The next request on that worker that commits (such as an unrelated `redeem` or `transfer`) commits the failed debit from `src`, permanently removing `amount_cents` from `src` without crediting `dst`.
  2. While uncommitted, `conn` holds SQLite's write lock across requests, causing other worker processes to fail with `sqlite3.OperationalError: database is locked` after the 5-second timeout.
- **Failing test:**
```python
def test_failed_transfer_does_not_leak_debit(conn):
    # setup: card "A" has 1000, card "B" has 500
    with pytest.raises(KeyError):
        transfer(conn, "A", "MISSING", 400)
    redeem(conn, "B", 100)  # commits on the same long-lived conn
    assert balances(conn, ["A", "B"]) == {"A": 1000, "B": 400}  # fails: A is 600
```
- **Minimal fix:** Wrap lines 29-43 in `with conn:` and remove the standalone `conn.commit()` at line 43 so any exception triggers `conn.rollback()`:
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

**3. SQL injection in `find_cards` (line 50)**
- **Failure mode:** Line 50 interpolates the `?status=` query parameter (noted on line 47) directly into SQL: `f" WHERE owner = ? AND status = '{status}' ORDER BY code"`. Passing `status = "active' OR '1'='1"` (or `' UNION SELECT code, balance_cents FROM cards --`) bypasses `owner = ?` and returns other users' card codes and balances, which can then be redeemed at checkout. Any benign value containing `'` raises `sqlite3.OperationalError`.
- **Minimal fix:** Parameterize `status`:
```python
    query = (
        "SELECT code, balance_cents FROM cards"
        " WHERE owner = ? AND status = ? ORDER BY code"
    )
    return conn.execute(query, (owner_email, status)).fetchall()
```

**4. `import_cards` drops trailing rows (line 69)**
- **Failure mode:** `range(len(rows) // BATCH)` uses floor division with `BATCH = 100`. Any remainder `len(rows) % 100` rows are never processed: importing 250 rows inserts only 200 (dropping the last 50), and importing fewer than 100 rows runs 0 iterations, inserts nothing, and returns `0`.
- **Minimal fix:** Step by `BATCH`:
```python
    for start in range(0, len(rows), BATCH):
        chunk = rows[start : start + BATCH]
```

### Minor Nits

- **Line 3:** `import time` is unused.
- **Line 14:** Use `if row is None:` instead of `if row == None:`.
- **Lines 17-18, 34-35, 41-42:** Error conditions are conflated: `redeem` raises the same `ValueError` for an inactive card and insufficient balance, and `transfer` raises `KeyError(dst)` when `dst` exists but is inactive (and `ValueError` when `src` does not exist).
- **Line 25 (`transfer`):** `src == dst` is not rejected; self-transfers subtract and re-add the same amount.
- **Lines 46, 55, 66:** Return/element type hints are unparameterized (`-> list`, `-> dict`, `Sequence[tuple]`). In `balances` (lines 59-61), `codes` is iterated twice; converting `codes = list(codes)` once avoids breaking if a caller passes a single-use iterator.
- **Lines 59-62 (`balances`):** Building one `IN (?, ...)` query will raise `sqlite3.OperationalError: too many SQL variables` if `len(codes)` exceeds SQLite's variable limit (999 on older builds, 32,766 on SQLite 3.32+); chunking `codes` prevents this.
- **Lines 71-76 (`import_cards`):** Committing inside the loop means a failure in a later chunk (for example, `sqlite3.IntegrityError` on a duplicate `code`) leaves earlier chunks committed. Consider wrapping the whole import in one `with conn:` transaction.
- **Startup connection settings (from PR description):** Multi-process readers and writers using default `sqlite3` settings (`journal_mode=DELETE`) will contend more than necessary; enabling `PRAGMA journal_mode=WAL` at startup would reduce reader/writer blocking.

Note: Findings are from reading the diff in the prompt (the workspace contains no source or test files to run against).
