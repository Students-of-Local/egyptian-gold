**Request changes: 5 blocking bugs.** I traced these by reading the diff. I did not run the code or the tests below.

## Blocking, worst first

### 1. SQL injection through `?status=` (line 50)
`status` is pasted into the SQL. With `x' OR '1'='1`, the filter becomes `owner = ? AND status = 'x' OR '1'='1'`. This matches every row, so any signed-in user gets every owner's card codes and balances.

```python
    query = (
        "SELECT code, balance_cents FROM cards"
        " WHERE owner = ? AND status = ? ORDER BY code"
    )
    return conn.execute(query, (owner_email, status)).fetchall()
```

### 2. Concurrent `redeem` calls double-spend (lines 13-21)
With default settings, the `SELECT` runs outside any transaction. Two workers can both read a balance of 1000, both pass the check, and both write 0. Both checkouts succeed, so 2000 is spent from a 1000 card.

Fix by replacing lines 13-22 so the check and the debit are one statement:

```python
    with conn:
        cur = conn.execute(
            "UPDATE cards SET balance_cents = balance_cents - ?"
            " WHERE code = ? AND status = 'active' AND balance_cents >= ?",
            (amount_cents, code, amount_cents),
        )
        row = conn.execute("SELECT balance_cents FROM cards WHERE code = ?", (code,)).fetchone()
        if row is None:
            raise KeyError("card not found")
        if cur.rowcount == 0:
            raise ValueError("card cannot cover this amount")
    return row[0]
```

### 3. A failed `transfer` leaves its transaction open (lines 35 and 42)
If `dst` is missing or inactive, line 42 raises after `src` has been debited, with no rollback. The next commit on this long-lived connection, from any later request, saves the debit and the money is lost.

Line 35 also leaves a transaction open. On both paths the worker keeps the write lock, so other workers' writes fail with `database is locked`.

Fix: put both updates in `with conn:` and drop line 43.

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
            raise KeyError("destination card not found or inactive")
```

### 4. Import drops the last partial batch (line 69)
`len(rows) // BATCH` rounds down. A file of 250 rows imports 200, and a file of 99 rows imports none. No error is raised.

```python
    for start in range(0, len(rows), BATCH):
        chunk = rows[start:start + BATCH]
```

### 5. Card codes are put in exception messages (lines 15 and 42)
`redeem` needs only the code to spend a card, so the code is a secret. `KeyError(code)` and `KeyError(dst)` put it in the exception, and any traceback log will record it. At line 42 it can be the real code of an inactive card.

Fix: use the fixed messages shown in the snippets for bugs 2 and 3. The exception type stays the same.

## Tests that should fail today

```python
import sqlite3

import pytest

from store.giftcards import balances, find_cards, import_cards, redeem, transfer


@pytest.fixture
def connect(tmp_path):
    opened = []

    def open_conn():
        conn = sqlite3.connect(tmp_path / "cards.db")
        opened.append(conn)
        return conn

    setup = open_conn()
    with setup:
        setup.execute(
            "CREATE TABLE cards(code TEXT PRIMARY KEY, owner TEXT,"
            " balance_cents INTEGER, status TEXT)"
        )
        setup.execute(
            "INSERT INTO cards VALUES ('A', 'ann@x.test', 1000, 'active'),"
            " ('B', 'bob@x.test', 500, 'active')"
        )
    yield open_conn
    for conn in opened:
        conn.close()


def test_status_is_not_sql(connect):
    assert find_cards(connect(), "ann@x.test", "x' OR '1'='1") == []


def test_redeem_cannot_double_spend(connect):
    first, second = connect(), connect()
    spent = []

    def other_worker(sql):
        # Runs just before the first worker's write transaction starts.
        if sql.startswith("BEGIN") and not spent:
            spent.append(redeem(second, "A", 1000))

    first.set_trace_callback(other_worker)
    with pytest.raises(ValueError, match="cannot cover"):
        redeem(first, "A", 1000)
    assert spent == [0]


@pytest.mark.parametrize("dst, amount, error", [("missing", 400, KeyError), ("B", 1001, ValueError)])
def test_failed_transfer_rolls_back(connect, dst, amount, error):
    conn = connect()
    with pytest.raises(error):
        transfer(conn, "A", dst, amount)
    assert not conn.in_transaction
    assert balances(conn, ["A", "B"]) == {"A": 1000, "B": 500}


@pytest.mark.parametrize("count", [99, 100, 101])
def test_import_loads_every_row(connect, count):
    rows = [(f"N{i}", "n@x.test", 1) for i in range(count)]
    conn = connect()
    assert import_cards(conn, rows) == count
    assert len(find_cards(conn, "n@x.test")) == count


@pytest.mark.parametrize("call", [
    lambda conn: redeem(conn, "SECRET-CODE", 1),
    lambda conn: transfer(conn, "A", "SECRET-CODE", 1),
])
def test_error_does_not_echo_code(connect, call):
    with pytest.raises(KeyError) as caught:
        call(connect())
    assert "SECRET-CODE" not in str(caught.value)
```

The 100-row import case passes today and guards the exact batch boundary.

## Nits
- Line 3: `time` is imported but unused.
- Line 14: use `row is None`.

## Verify
- Does the caller of `transfer` check that the signed-in user owns `src`? The function does not.
- Is `owner_email` always taken from the session, never from request input?
- Can the nightly file repeat codes that were already imported? A duplicate raises `IntegrityError`, and batches before it stay committed, so a rerun fails on those rows. If this can happen, decide between one transaction for the whole file and an explicit duplicate policy.
- How many codes can reach `balances`? SQLite limits the number of `?` parameters per query, and the limit depends on the version and build.
