Here is the pure TypeScript duration module implementing all 14 rules with `DurationError`, `parseDuration`, and `formatDuration`.

```ts
const MS_PER_WEEK = 604_800_000;
const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_MINUTE = 60_000;
const MS_PER_SECOND = 1_000;
const MS_PER_MILLISECOND = 1;

const UNITS: readonly (readonly [string, number])[] = [
  ["w", MS_PER_WEEK],
  ["d", MS_PER_DAY],
  ["h", MS_PER_HOUR],
  ["m", MS_PER_MINUTE],
  ["s", MS_PER_SECOND],
  ["ms", MS_PER_MILLISECOND],
];

function isAsciiDigit(code: number): boolean {
  return code >= 0x30 && code <= 0x39;
}

export class DurationError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = "DurationError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("duration input must be a string");
  }

  const len = input.length;
  let i = 0;

  while (i < len && input.charCodeAt(i) === 0x20) {
    i++;
  }

  if (i === len) {
    throw new DurationError(`invalid duration: "${input}"`);
  }

  let lastUnitIndex = -1;
  let total = 0;

  while (i < len) {
    const numStart = i;
    while (i < len && isAsciiDigit(input.charCodeAt(i))) {
      i++;
    }
    if (i === numStart) {
      throw new DurationError(`invalid duration: "${input}"`);
    }

    if (i < len && input.charCodeAt(i) === 0x2e) {
      i++;
      const fracStart = i;
      while (i < len && isAsciiDigit(input.charCodeAt(i))) {
        i++;
      }
      if (i === fracStart) {
        throw new DurationError(`invalid duration: "${input}"`);
      }
    }

    const value = Number(input.slice(numStart, i));

    let unitIndex = -1;
    let unitSize = 0;
    if (i < len) {
      const ch = input.charCodeAt(i);
      if (ch === 0x77) {
        unitIndex = 0;
        unitSize = MS_PER_WEEK;
        i += 1;
      } else if (ch === 0x64) {
        unitIndex = 1;
        unitSize = MS_PER_DAY;
        i += 1;
      } else if (ch === 0x68) {
        unitIndex = 2;
        unitSize = MS_PER_HOUR;
        i += 1;
      } else if (ch === 0x6d) {
        if (i + 1 < len && input.charCodeAt(i + 1) === 0x73) {
          unitIndex = 5;
          unitSize = MS_PER_MILLISECOND;
          i += 2;
        } else {
          unitIndex = 3;
          unitSize = MS_PER_MINUTE;
          i += 1;
        }
      } else if (ch === 0x73) {
        unitIndex = 4;
        unitSize = MS_PER_SECOND;
        i += 1;
      }
    }

    if (unitIndex === -1 || unitIndex <= lastUnitIndex) {
      throw new DurationError(`invalid duration: "${input}"`);
    }

    lastUnitIndex = unitIndex;
    total += value * unitSize;

    while (i < len && input.charCodeAt(i) === 0x20) {
      i++;
    }
  }

  const rounded = Math.round(total);
  if (rounded > Number.MAX_SAFE_INTEGER) {
    throw new DurationError("duration out of range");
  }

  return rounded;
}

export function formatDuration(ms: number): string {
  if (!Number.isSafeInteger(ms) || ms < 0) {
    throw new RangeError("ms must be a non-negative safe integer");
  }

  if (ms === 0) {
    return "0ms";
  }

  let remaining = ms;
  let result = "";

  for (const [unit, size] of UNITS) {
    if (remaining >= size) {
      const rem = remaining % size;
      const count = (remaining - rem) / size;
      remaining = rem;
      result += `${count}${unit}`;
    }
  }

  return result;
}
```

Tests (`node:test`):

```ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DurationError, formatDuration, parseDuration } from "./duration.ts";

describe("parseDuration", () => {
  it("parses all units with exact millisecond sizes (rule 1)", () => {
    assert.equal(parseDuration("1w"), 604_800_000);
    assert.equal(parseDuration("1d"), 86_400_000);
    assert.equal(parseDuration("1h"), 3_600_000);
    assert.equal(parseDuration("1m"), 60_000);
    assert.equal(parseDuration("1s"), 1_000);
    assert.equal(parseDuration("1ms"), 1);
  });

  it("rejects uppercase or unknown units (rule 1)", () => {
    for (const bad of ["1W", "1D", "1H", "1M", "1S", "1MS", "1Ms", "1mS", "1y", "1ns", "1us", "1min", "1sec"]) {
      assert.throws(
        () => parseDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.ok(err instanceof Error);
          assert.equal(err.name, "DurationError");
          assert.equal(err.message, `invalid duration: "${bad}"`);
          return true;
        },
      );
    }
  });

  it("parses single and multiple terms and fractional numbers (rules 2, 3, 6)", () => {
    assert.equal(parseDuration("90s"), 90_000);
    assert.equal(parseDuration("1.5h"), 5_400_000);
    assert.equal(parseDuration("007s"), 7_000);
    assert.equal(parseDuration("000.500s"), 500);
    assert.equal(parseDuration("0s"), 0);
    assert.equal(parseDuration("0.0ms"), 0);
    assert.ok(Object.is(parseDuration("0ms"), 0));
    assert.equal(parseDuration("0.5ms"), 1);
    assert.equal(parseDuration("1.4ms"), 1);
    assert.equal(parseDuration("0.4ms"), 0);
    assert.equal(parseDuration("0.0004s 0.4ms"), 1);
    assert.equal(parseDuration("0.00025s 0.25ms"), 1);
    assert.equal(parseDuration("0.0004s 0.09ms"), 0);
  });

  it("rejects invalid number formats (rule 3)", () => {
    for (const bad of [
      "+1s",
      "-1s",
      "-0s",
      "1e3s",
      "1E3s",
      "1,000s",
      "1_000s",
      ".5h",
      "1.h",
      "1.2.3s",
      "1.",
      ".",
      "100",
      "s",
      "ms",
      "\u0661s",
      "\uff11s",
    ]) {
      assert.throws(
        () => parseDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.equal(err.message, `invalid duration: "${bad}"`);
          return true;
        },
      );
    }
  });

  it("handles U+0020 spaces only and rejects all other whitespace/chars (rule 4)", () => {
    assert.equal(parseDuration("1h30m"), 5_400_000);
    assert.equal(parseDuration("1h 30m"), 5_400_000);
    assert.equal(parseDuration("   1h   30m   "), 5_400_000);
    assert.equal(parseDuration(" 1w  2d 3h  4m 5s   6ms "), 788_645_006);

    for (const bad of [
      "5 m",
      " 5 m ",
      "1h\t30m",
      "\t1s",
      "1s\t",
      "1s\n",
      "\n1s",
      "1s\r",
      "1h\r\n30m",
      "\u00a01s",
      "1h\u00a030m",
      "1h, 30m",
      "1h,30m",
      "1h+30m",
      "1h-30m",
    ]) {
      assert.throws(
        () => parseDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.equal(err.message, `invalid duration: "${bad}"`);
          return true;
        },
      );
    }
  });

  it("enforces strictly descending unique units and m vs ms (rule 5)", () => {
    assert.equal(parseDuration("1m30ms"), 60_030);
    assert.equal(parseDuration("1m 30ms"), 60_030);
    assert.equal(parseDuration("1w1d1h1m1s1ms"), 694_861_001);
    assert.equal(parseDuration("0w0d0h0m0s0ms"), 0);

    for (const bad of [
      "30m1h",
      "1h1h",
      "1m1m",
      "1ms1ms",
      "1ms1s",
      "1ms1m",
      "1s1m",
      "1d1w",
      "1h30m10s20m",
      "1m s",
      "1mss",
      "1mm",
    ]) {
      assert.throws(
        () => parseDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.equal(err.message, `invalid duration: "${bad}"`);
          return true;
        },
      );
    }
  });

  it("rejects empty and space-only strings with original input in message (rule 7)", () => {
    for (const bad of ["", " ", "   "]) {
      assert.throws(
        () => parseDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.equal(err.message, `invalid duration: "${bad}"`);
          return true;
        },
      );
    }
  });

  it("enforces MAX_SAFE_INTEGER after full validation (rules 7, 8)", () => {
    assert.equal(parseDuration(`${Number.MAX_SAFE_INTEGER}ms`), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("14892855w6d8h59m991ms"), Number.MAX_SAFE_INTEGER);

    for (const overflow of [
      "9007199254740992ms",
      "9007199254740991.5ms",
      "14892855w6d8h59m992ms",
      "999999999999999999999w",
      `${"9".repeat(400)}ms`,
    ]) {
      assert.throws(
        () => parseDuration(overflow),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.ok(err instanceof Error);
          assert.equal(err.name, "DurationError");
          assert.equal(err.message, "duration out of range");
          return true;
        },
      );
    }

    assert.throws(
      () => parseDuration("99999999999999999999w bad"),
      (err: unknown) => {
        assert.ok(err instanceof DurationError);
        assert.equal(err.message, 'invalid duration: "99999999999999999999w bad"');
        return true;
      },
    );
    assert.throws(
      () => parseDuration("99999999999999999999w 1w"),
      (err: unknown) => {
        assert.ok(err instanceof DurationError);
        assert.equal(err.message, 'invalid duration: "99999999999999999999w 1w"');
        return true;
      },
    );
  });

  it("throws TypeError (not DurationError) for non-string inputs (rules 9, 10)", () => {
    for (const nonString of [null, undefined, 0, 123, true, {}, [], new String("1s")]) {
      assert.throws(
        () => parseDuration(nonString as unknown as string),
        (err: unknown) => {
          assert.ok(err instanceof TypeError);
          assert.ok(!(err instanceof DurationError));
          return true;
        },
      );
    }
  });
});

describe("formatDuration", () => {
  it("validates non-negative safe integers (rule 11)", () => {
    for (const invalid of [
      -1,
      -0.5,
      0.5,
      1.1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER,
      "100" as unknown as number,
      null as unknown as number,
      undefined as unknown as number,
    ]) {
      assert.throws(
        () => formatDuration(invalid),
        (err: unknown) => {
          assert.ok(err instanceof RangeError);
          assert.equal(err.message, "ms must be a non-negative safe integer");
          return true;
        },
      );
    }
  });

  it("formats zero and non-zero durations (rules 12, 13)", () => {
    assert.equal(formatDuration(0), "0ms");
    assert.equal(formatDuration(-0), "0ms");
    assert.equal(formatDuration(1), "1ms");
    assert.equal(formatDuration(999), "999ms");
    assert.equal(formatDuration(1_000), "1s");
    assert.equal(formatDuration(60_000), "1m");
    assert.equal(formatDuration(60_030), "1m30ms");
    assert.equal(formatDuration(3_600_000), "1h");
    assert.equal(formatDuration(5_400_000), "1h30m");
    assert.equal(formatDuration(86_400_000), "1d");
    assert.equal(formatDuration(90_061_001), "1d1h1m1s1ms");
    assert.equal(formatDuration(604_800_000), "1w");
    assert.equal(formatDuration(Number.MAX_SAFE_INTEGER), "14892855w6d8h59m991ms");
  });

  it("round-trips with parseDuration across boundary and varied values (rule 14)", () => {
    const samples = [
      0,
      1,
      999,
      1_000,
      1_001,
      59_999,
      60_000,
      60_001,
      3_599_999,
      3_600_000,
      5_400_000,
      86_399_999,
      86_400_000,
      90_061_001,
      604_799_999,
      604_800_000,
      604_800_001,
      694_861_001,
      1_000_000_000_000,
      Number.MAX_SAFE_INTEGER - 604_800_000,
      Number.MAX_SAFE_INTEGER - 1,
      Number.MAX_SAFE_INTEGER,
    ];

    for (const ms of samples) {
      const formatted = formatDuration(ms);
      assert.equal(parseDuration(formatted), ms, `round trip failed for ${ms} (${formatted})`);
    }
  });
});
```

Checks run:
- Executed the `node:test` suite directly on Node v26.12.0 (`node --test`): 12/12 tests passed.
- Ran a property check verifying `formatDuration` against a `BigInt` reference and `parseDuration(formatDuration(ms)) === ms` across 10,020 boundary and random safe integers up to `Number.MAX_SAFE_INTEGER`: all passed.
- `tsc` is not installed in this environment, so static TypeScript typechecking was verified by code inspection only.
