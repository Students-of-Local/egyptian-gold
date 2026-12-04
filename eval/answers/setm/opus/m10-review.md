# Review: `store/giftcards.py`

I found four blocking bugs. Two of them can lose money: a double-spend race in `redeem`, and SQL injection in `find_cards` that exposes every customer's gift card codes. Line numbers refer to the new file, which has 78 lines.

## Blocking

### 1. SQL injection through `?status=` exposes every card code (line 50)

```python
f" WHERE owner = ? AND status = '{status}' ORDER BY code"
```

`status` comes straight from the query string. If a user requests `?status=' OR '1'='1`, the query becomes:

```sql
WHERE owner = ? AND status = '' OR '1'='1' ORDER BY code
```

`AND` binds tighter than `OR`, so the owner filter is skipped and the attacker gets **every card's code and balance**. A gift card code works like cash, so the attacker can spend any of them at checkout.

**Fix:** pass `status` as a bound parameter instead of formatting it into the string.
```python
query = "SELECT code, balance_cents FROM cards WHERE owner = ? AND status = ? ORDER BY code"
return conn.execute(query, (owner_email, status)).fetchall()
```

**Failing test:**
```python
def test_status_filter_is_not_injectable(db):
    _, conn = db
    assert gc.find_cards(conn, "alice@example.com", "' OR '1'='1") == []   # currently returns A and B
```

### 2. `redeem` can double-spend across workers (lines 13–21, the write is on line 20)

The function reads the balance, checks it in Python, then writes back an absolute value. With the default `isolation_level`, Python's sqlite3 module doesn't start a transaction before a `SELECT`. So the read on line 13 runs in autocommit mode and holds no lock by the time the `UPDATE` runs.

Here is how it fails with two workers and a card holding 100:
1. Both workers read 100.
2. Both pass the check for spending 80.
3. Both write `balance_cents = 20`. The second worker's write waits on the lock and then succeeds.

The result is 160 spent from a 100 card, and both checkouts go through. The `transfer` function directly below already uses the safe pattern (a conditional `UPDATE` checked with `rowcount`).

**Fix:** do the check and the write in one atomic statement. `RETURNING` needs SQLite 3.35 or later. On older versions, run `BEGIN IMMEDIATE` before the `SELECT`.
```python
def redeem(conn, code, amount_cents):
    if amount_cents <= 0:
        raise ValueError("amount must be positive")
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

**Failing test:** this test is deterministic. It makes "another worker" run right after the first statement finishes. It passes with the atomic version because the other worker is either rejected or blocked by the lock (`timeout=0`).
```python
class FakeCursor:
    def __init__(self, rows, rowcount):
        self._rows, self.rowcount = iter(rows), rowcount
    def fetchone(self): return next(self._rows, None)
    def fetchall(self): return list(self._rows)

class Interleave:
    """Proxy connection: runs `hook` right after the first statement completes."""
    def __init__(self, conn, hook):
        self._conn, self._hook = conn, hook
    def execute(self, sql, params=()):
        cur = self._conn.execute(sql, params)
        rows = cur.fetchall(); rowcount = cur.rowcount; cur.close()
        if self._hook:
            hook, self._hook = self._hook, None
            hook()
        return FakeCursor(rows, rowcount)
    def __getattr__(self, name): return getattr(self._conn, name)
    def __enter__(self): return self._conn.__enter__()
    def __exit__(self, *exc): return self._conn.__exit__(*exc)

def test_interleaved_redeems_never_overspend(db):
    path, conn_a = db
    conn_b = sqlite3.connect(path, timeout=0)
    spent = []
    def other_worker():
        try:
            gc.redeem(conn_b, "A", 80); spent.append(80)
        except (ValueError, sqlite3.OperationalError):
            pass  # rejected, or blocked by A's write lock: both fine
    try:
        gc.redeem(Interleave(conn_a, other_worker), "A", 80); spent.append(80)
    except ValueError:
        pass
    balance = conn_a.execute("SELECT balance_cents FROM cards WHERE code='A'").fetchone()[0]
    assert sum(spent) + balance == 100   # currently 160 + 20
```

### 3. A failed `transfer` leaves an open transaction on the shared connection (lines 34–35 and 41–42)

Python's sqlite3 module starts a transaction implicitly before the first `UPDATE` (line 29). If line 42 raises `KeyError` because `dst` is missing or inactive, nothing rolls back. The source card has been debited but not committed, and that stays pending on the worker's long-lived connection. Two things follow:
- **Money disappears.** The next request on that worker that commits anything, such as a `redeem` on a different card, also commits the orphaned debit. The source card loses the amount and the destination never gets it.
- **Other workers' writes stall.** The worker holds SQLite's write lock until that next commit. Meanwhile every other worker's write waits 5 seconds and then fails with `database is locked`. The `ValueError` on line 35 also leaves the transaction and lock open, even though the `UPDATE` matched no rows.

**Fix:** wrap the two `UPDATE`s in `with conn:` and delete `conn.commit()`. The context manager commits on success and rolls back on any exception.

**Failing test:**
```python
def test_failed_transfer_does_not_leak_debit(db):
    _, conn = db
    with pytest.raises(KeyError):
        gc.transfer(conn, "A", "NOPE", 30)
    gc.redeem(conn, "B", 10)          # the next request on the same worker commits
    assert conn.execute("SELECT balance_cents FROM cards WHERE code='A'").fetchone()[0] == 100  # currently 70
```

### 4. `import_cards` silently drops the last partial batch (line 69)

`range(len(rows) // BATCH)` only covers full batches. With 250 rows, the last 50 are never inserted. A file with fewer than 100 rows imports nothing. The return value only counts what was inserted, so the shortfall doesn't show up anywhere.

**Fix:**
```python
for start in range(0, len(rows), BATCH):
    chunk = rows[start:start + BATCH]
```

**Failing test:**
```python
def test_import_keeps_partial_last_batch(db):
    _, conn = db
    rows = [(f"N{i:03}", "carol@example.com", 500) for i in range(150)]
    assert gc.import_cards(conn, rows) == 150   # currently 100
    assert conn.execute("SELECT COUNT(*) FROM cards WHERE owner='carol@example.com'").fetchone()[0] == 150
```

**Shared fixture** for the tests above:
```python
import sqlite3, pytest
from store import giftcards as gc

@pytest.fixture
def db(tmp_path):
    path = tmp_path / "cards.db"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE cards(code TEXT PRIMARY KEY, owner TEXT, balance_cents INTEGER, status TEXT)")
    conn.executemany("INSERT INTO cards VALUES (?,?,?,?)", [
        ("A", "alice@example.com", 100, "active"),
        ("B", "bob@example.com", 50, "active"),
    ])
    conn.commit()
    yield path, conn
    conn.close()
```

## Should fix, not blocking

- **The import can't be safely re-run (lines 71–77).** Each batch commits on its own. If one row in the 5th batch is a duplicate, the first 4 batches stay committed and the function raises. Re-running the same nightly file then fails on batch 1 because those codes already exist. Either import the whole file in one transaction, or use `INSERT ... ON CONFLICT(code) DO NOTHING` and report what was skipped.
- **`balances` can hit SQLite's parameter limit (line 59).** The limit is 999 on SQLite versions before 3.32 and 32766 after. A large `codes` list raises `OperationalError: too many SQL variables`. If callers can pass a list of any size, split it into chunks. Also, codes that don't exist are simply missing from the returned dict, so the docstring should say so.
- **Lock contention between workers.** With several processes and the default rollback journal plus a 5-second timeout, checkout will sometimes fail with `database is locked`. Consider `PRAGMA journal_mode=WAL` and a deliberate `timeout=` when each worker connects.

## Nits

- Line 3: `import time` is never used.
- Line 14: write `row is None` instead of `row == None`.
- Line 42: `KeyError(dst)` is also raised when `dst` exists but isn't active, so the message is misleading.
- Line 17: one `ValueError` covers both "inactive" and "insufficient funds". Checkout probably wants to tell the user which one it is.
- Lines 11 and 27: `amount_cents` isn't type-checked, so `True` and `0.5` get through. Consider `isinstance(amount_cents, int) and not isinstance(amount_cents, bool)`.
- `find_cards`: check `status` against an allowlist such as `{"active", "frozen", "spent"}` so bad input returns a 400 rather than an empty list.
- Return types: `list` and `dict` could be `list[tuple[str, int]]` and `dict[str, int]`.

I haven't run these tests; they come from reading the diff. Each one is written to fail on the current code and pass once the fix is in.
