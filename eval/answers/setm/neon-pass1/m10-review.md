Request changes: 4 blocking bugs in `store/giftcards.py`.

## Blocking bugs

### 1. SQL injection in `find_cards` (`store/giftcards.py`, line 50)

`status` comes from the `?status=` query parameter and is interpolated directly into the SQL string (`status = '{status}'`). Passing `status="' OR '1'='1"` produces `WHERE owner = ? AND status = '' OR '1'='1' ORDER BY code`, which matches every row in `cards` because `AND` binds tighter than `OR`, returning every other customer's gift card codes and balances (and any value with a single quote can trigger `sqlite3.OperationalError`).

Minimal fix (replace lines 48-52):
```python
    query = (
        "SELECT code, balance_cents FROM cards"
        " WHERE owner = ? AND status = ? ORDER BY code"
    )
    return conn.execute(query, (owner_email, status)).fetchall()
```

Test that fails today:
Seed `("C1", "alice@example.com", 500, "active")` and `("C2", "bob@example.com", 900, "active")`, then assert `find_cards(conn, "alice@example.com", "' OR '1'='1") == []`. Today it returns `[("C1", 500), ("C2", 900)]`.

### 2. Double-spend / lost update race condition in `redeem` (`store/giftcards.py`, lines 13-21)

With Python `sqlite3`'s default `isolation_level=""`, the `SELECT` on line 13 does not start a transaction or acquire a write lock, and the `UPDATE` on line 20 overwrites `balance_cents` unconditionally. Two worker processes redeeming `600` concurrently on a `1000`-cent card can both read `(1000, "active")` at line 13, pass line 17, and write `400` at line 20, spending `1200` cents from a `1000`-cent card and leaving a balance of `400`; a concurrent status change away from `"active"` between lines 13 and 20 is also ignored.

Minimal fix (replace lines 13-22):
```python
    with conn:
        cur = conn.execute(
            "UPDATE cards SET balance_cents = balance_cents - ?"
            " WHERE code = ? AND status = 'active' AND balance_cents >= ?",
            (amount_cents, code, amount_cents),
        )
        if cur.rowcount == 0:
            row = conn.execute(
                "SELECT 1 FROM cards WHERE code = ?", (code,)
            ).fetchone()
            if row is None:
                raise KeyError(code)
            raise ValueError("card cannot cover this amount")
        (new_balance,) = conn.execute(
            "SELECT balance_cents FROM cards WHERE code = ?", (code,)
        ).fetchone()
    return new_balance
```

Test that fails today:
Open two connections (`conn1`, `conn2`) to the same SQLite file with card `("C1", "a@example.com", 1000, "active")`. Interleave `redeem(conn1, "C1", 600)` and `redeem(conn2, "C1", 600)` so both execute line 13 before either executes line 20: today both return `400` and leave `balance_cents == 400`, instead of one succeeding with `400` and the second raising `ValueError`.

### 3. Unrolled-back transaction on error in `transfer` (`store/giftcards.py`, lines 29-43)

With default `isolation_level=""`, the `UPDATE` at line 29 starts an implicit transaction on the worker's long-lived connection, and neither error path (line 35 or line 42) rolls it back. When `dst` is missing or inactive (line 42 raises `KeyError`), the debit on `src` stays open and is permanently committed by the next unrelated request on that worker that calls `conn.commit()`, destroying `amount_cents` from `src` without crediting `dst`; on both line 35 and line 42, the open transaction also keeps a SQLite write lock held, causing writes from other workers to fail with `sqlite3.OperationalError: database is locked`.

Minimal fix (replace lines 29-43):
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

Test that fails today:
Seed `("SRC", "a@example.com", 1000, "active")` and `("OTHER", "b@example.com", 500, "active")`. Call `transfer(conn, "SRC", "MISSING", 400)` and catch `KeyError`, assert `not conn.in_transaction`, then call `redeem(conn, "OTHER", 100)` on the same `conn` and assert `SRC` still has `balance_cents == 1000`. Today `conn.in_transaction` stays `True` and `SRC` permanently drops to `600`.

### 4. Silent drop of trailing rows in `import_cards` (`store/giftcards.py`, line 69)

`range(len(rows) // BATCH)` uses floor division, so whenever `len(rows)` is not a multiple of `100`, the last `len(rows) % 100` rows are never inserted and no error is raised. Any nightly file with fewer than `100` rows inserts `0` rows and returns `0`.

Minimal fix (replace lines 69-70):
```python
    for start in range(0, len(rows), BATCH):
        chunk = rows[start:start + BATCH]
```

Test that fails today:
Assert `import_cards(conn, [("C1", "a@example.com", 500)]) == 1` (or pass 105 rows and assert 105 returned and 105 rows stored). Today it returns `0` (or `100`) and omits the remaining rows.

## Minor nits

- `store/giftcards.py`, line 3: `import time` is unused.
- `store/giftcards.py`, line 14: Use `if row is None:` instead of `if row == None:`.
- `store/giftcards.py`, line 42: `transfer` raises `KeyError(dst)` when `dst` exists with a non-active status, while an inactive `src` raises `ValueError`.
- `store/giftcards.py`, lines 46, 55, 66: Parameterize the collection type annotations (`list[tuple[str, int]]`, `dict[str, int]`, `Sequence[tuple[str, str, int]]`).

## Verify

- Can callers pass more codes to `balances` than the deployment's `SQLITE_MAX_VARIABLE_NUMBER` limit (999 before SQLite 3.32, 32766 default in 3.32+)? If so, `balances` should chunk queries by `BATCH` (its `IN ({marks})` query is already safe against SQL injection because `marks` contains only `?`).
- Should `import_cards` roll back the entire file or be idempotent on retry if a later batch raises `sqlite3.IntegrityError` on a duplicate `code`, since `with conn:` inside the loop commits earlier batches?
- Do worker connections enable `PRAGMA journal_mode=WAL` or a larger `busy_timeout`? Default `sqlite3` settings (`DELETE` journal mode, 5-second timeout) across multiple worker processes increase lock contention between readers and writers.
