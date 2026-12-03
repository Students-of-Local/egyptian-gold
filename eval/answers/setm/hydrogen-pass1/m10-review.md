Request changes: 4 blocking bugs.

## Blocking bugs

### 1. SQL injection in `find_cards` (`store/giftcards.py:48-52`)
Line 50 interpolates `status` (which comes from the `?status=` query parameter) directly into the SQL string via `f" WHERE owner = ? AND status = '{status}' ORDER BY code"`. Passing `status="' OR '1'='1"` turns the `WHERE` clause into `owner = ? AND status = '' OR '1'='1'`, returning every user's card codes and balances instead of only the signed-in owner's cards.

Minimal fix:
```python
    query = (
        "SELECT code, balance_cents FROM cards"
        " WHERE owner = ? AND status = ? ORDER BY code"
    )
    return conn.execute(query, (owner_email, status)).fetchall()
```

Test that fails today:
```python
def test_find_cards_rejects_status_injection(conn):
    conn.executemany(
        "INSERT INTO cards VALUES (?, ?, ?, ?)",
        [("C1", "alice@x", 100, "active"), ("C2", "bob@x", 200, "active")],
    )
    conn.commit()
    assert find_cards(conn, "alice@x", status="' OR '1'='1") == []
```

### 2. Un-rolled-back transaction in `transfer` (`store/giftcards.py:29-43`)
Line 29 runs an `UPDATE` that implicitly begins a write transaction on the worker's long-lived connection, and lines 35 and 42 raise `ValueError` or `KeyError` without calling `conn.rollback()`. When `dst` is missing or inactive, `src` stays debited in an open transaction that blocks other worker processes and gets committed on that worker's next `conn.commit()` or `with conn:` exit, permanently losing `amount_cents` from `src`.

Minimal fix:
```python
def transfer(conn: sqlite3.Connection, src: str, dst: str, amount_cents: int) -> None:
    """Move amount_cents from one active card to another."""
    if amount_cents <= 0:
        raise ValueError("amount must be positive")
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
```python
def test_transfer_rolls_back_debit_on_missing_dst(conn):
    conn.executemany(
        "INSERT INTO cards VALUES (?, ?, ?, ?)",
        [("SRC", "a@x", 500, "active"), ("OTHER", "b@x", 100, "active")],
    )
    conn.commit()
    with pytest.raises(KeyError):
        transfer(conn, "SRC", "MISSING", 200)
    redeem(conn, "OTHER", 50)
    assert balances(conn, ["SRC"])["SRC"] == 500
```

### 3. Lost update and double-spend race in `redeem` (`store/giftcards.py:13-21`)
Line 13 reads `balance_cents, status` with a `SELECT` (which does not acquire a write lock under default `sqlite3` settings), lines 17-19 check and subtract in Python, and line 20 overwrites `balance_cents` unconditionally. Two worker processes calling `redeem(conn, code, 500)` concurrently on a card with `balance_cents = 500` both read `500`, both pass line 17, and both write `0`, spending 1000 cents from a 500-cent card.

Minimal fix:
```python
def redeem(conn: sqlite3.Connection, code: str, amount_cents: int) -> int:
    """Spend amount_cents from a card at checkout. Returns the new balance."""
    if amount_cents <= 0:
        raise ValueError("amount must be positive")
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

Test that fails today:
```python
def test_redeem_concurrent_cannot_double_spend(tmp_path):
    db = tmp_path / "cards.db"
    setup = sqlite3.connect(db)
    setup.execute("CREATE TABLE cards(code TEXT PRIMARY KEY, owner TEXT, balance_cents INTEGER, status TEXT)")
    setup.commit()
    setup.close()

    for i in range(50):
        code = f"C{i}"
        c1, c2 = sqlite3.connect(db), sqlite3.connect(db)
        c1.execute("INSERT INTO cards VALUES (?, 'a@x', 500, 'active')", (code,))
        c1.commit()
        barrier = threading.Barrier(2)
        results = []

        def worker(conn):
            barrier.wait()
            try:
                results.append(("ok", redeem(conn, code, 500)))
            except ValueError:
                results.append(("err", None))

        t1 = threading.Thread(target=worker, args=(c1,))
        t2 = threading.Thread(target=worker, args=(c2,))
        t1.start(); t2.start(); t1.join(); t2.join()
        c1.close(); c2.close()
        assert sorted(r[0] for r in results) == ["err", "ok"]
```

### 4. Trailing partial batch dropped in `import_cards` (`store/giftcards.py:69-70`)
Line 69 loops `range(len(rows) // BATCH)` with `BATCH = 100`, so floor division discards the remainder `len(rows) % 100` rows. Any import under 100 rows inserts 0 rows and returns `0`, and larger imports not divisible by 100 silently drop up to 99 cards.

Minimal fix:
```python
    for start in range(0, len(rows), BATCH):
        chunk = rows[start:start + BATCH]
```

Test that fails today:
```python
def test_import_cards_imports_partial_batch(conn):
    rows = [(f"C{i}", "a@x", 100) for i in range(105)]
    assert import_cards(conn, rows) == 105
    assert len(balances(conn, [r[0] for r in rows])) == 105
```

## Nits
- `store/giftcards.py:3`: `import time` is unused.
- `store/giftcards.py:14`: `if row == None:` should be `if row is None:`.
- `store/giftcards.py:60-62`: `balances` interpolates one `?` per item in `codes`, which raises `sqlite3.OperationalError: too many SQL variables` if `len(codes)` exceeds SQLite's bind parameter limit (999 or 32766 depending on version).

## Verify
- Connection setup and callers: workers open `sqlite3` with default `DELETE` journal mode and a 5s busy timeout; do callers retry `sqlite3.OperationalError: database is locked`, or should startup enable `WAL` mode?
- Partial failure in `import_cards`: each `BATCH` of 100 commits independently; should an `IntegrityError` on a later batch roll back the whole file instead of leaving earlier batches committed?
- Self-transfers in `transfer`: when `src == dst` on an active card with sufficient balance, `transfer` leaves the balance unchanged; should `src == dst` raise `ValueError` instead?

Only read the diff pasted in the prompt (`store/giftcards.py` is not present in the workspace, so no tests were executed).
