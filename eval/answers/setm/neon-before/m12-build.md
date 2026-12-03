Here is the pure TypeScript duration module exporting `DurationError`, `parseDuration`, and `formatDuration`, followed by its `node:test` suite.

```ts
interface UnitSpec {
  readonly name: string;
  readonly ms: number;
}

interface ParsedTerm {
  readonly intPart: bigint;
  readonly fracStr: string;
  readonly unitMs: bigint;
}

const UNITS: readonly UnitSpec[] = [
  { name: "w", ms: 604800000 },
  { name: "d", ms: 86400000 },
  { name: "h", ms: 3600000 },
  { name: "m", ms: 60000 },
  { name: "s", ms: 1000 },
  { name: "ms", ms: 1 },
];

const SPACE = 0x20;
const DOT = 0x2e;
const DIGIT_0 = 0x30;
const DIGIT_9 = 0x39;
const CHAR_W = 0x77;
const CHAR_D = 0x64;
const CHAR_H = 0x68;
const CHAR_M = 0x6d;
const CHAR_S = 0x73;
const MAX_SAFE_INTEGER_BIGINT = 9007199254740991n;

export class DurationError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = "DurationError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function invalidDuration(input: string): DurationError {
  return new DurationError(`invalid duration: "${input}"`);
}

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("Duration input must be a string");
  }

  const len = input.length;
  let pos = 0;

  while (pos < len && input.charCodeAt(pos) === SPACE) {
    pos++;
  }

  if (pos === len) {
    throw invalidDuration(input);
  }

  const terms: ParsedTerm[] = [];
  let lastUnitIndex = -1;
  let maxScale = 0;
  let overflow = false;

  while (pos < len) {
    const intStart = pos;
    while (pos < len) {
      const code = input.charCodeAt(pos);
      if (code < DIGIT_0 || code > DIGIT_9) {
        break;
      }
      pos++;
    }
    if (pos === intStart) {
      throw invalidDuration(input);
    }
    const intEnd = pos;

    let fracStart = pos;
    let fracEnd = pos;
    if (pos < len && input.charCodeAt(pos) === DOT) {
      pos++;
      fracStart = pos;
      while (pos < len) {
        const code = input.charCodeAt(pos);
        if (code < DIGIT_0 || code > DIGIT_9) {
          break;
        }
        pos++;
      }
      if (pos === fracStart) {
        throw invalidDuration(input);
      }
      fracEnd = pos;
    }

    if (pos >= len) {
      throw invalidDuration(input);
    }

    let unitIndex: number;
    let unitMs: bigint;
    switch (input.charCodeAt(pos)) {
      case CHAR_W:
        unitIndex = 0;
        unitMs = 604800000n;
        pos++;
        break;
      case CHAR_D:
        unitIndex = 1;
        unitMs = 86400000n;
        pos++;
        break;
      case CHAR_H:
        unitIndex = 2;
        unitMs = 3600000n;
        pos++;
        break;
      case CHAR_M:
        if (pos + 1 < len && input.charCodeAt(pos + 1) === CHAR_S) {
          unitIndex = 5;
          unitMs = 1n;
          pos += 2;
        } else {
          unitIndex = 3;
          unitMs = 60000n;
          pos++;
        }
        break;
      case CHAR_S:
        unitIndex = 4;
        unitMs = 1000n;
        pos++;
        break;
      default:
        throw invalidDuration(input);
    }

    if (unitIndex <= lastUnitIndex) {
      throw invalidDuration(input);
    }
    lastUnitIndex = unitIndex;

    let trimmedIntStart = intStart;
    while (trimmedIntStart < intEnd && input.charCodeAt(trimmedIntStart) === DIGIT_0) {
      trimmedIntStart++;
    }
    const intLen = intEnd - trimmedIntStart;

    let trimmedFracEnd = fracEnd;
    while (trimmedFracEnd > fracStart && input.charCodeAt(trimmedFracEnd - 1) === DIGIT_0) {
      trimmedFracEnd--;
    }
    const fracLen = trimmedFracEnd - fracStart;

    if (intLen > 16) {
      overflow = true;
    } else {
      const intPart = intLen === 0 ? 0n : BigInt(input.slice(trimmedIntStart, intEnd));
      const fracStr = fracLen === 0 ? "" : input.slice(fracStart, trimmedFracEnd);
      if (fracLen > maxScale) {
        maxScale = fracLen;
      }
      terms.push({ intPart, fracStr, unitMs });
    }

    while (pos < len && input.charCodeAt(pos) === SPACE) {
      pos++;
    }
  }

  if (overflow) {
    throw new DurationError("duration out of range");
  }

  let totalInt = 0n;
  for (const term of terms) {
    totalInt += term.intPart * term.unitMs;
  }

  if (totalInt > MAX_SAFE_INTEGER_BIGINT) {
    throw new DurationError("duration out of range");
  }

  if (maxScale === 0) {
    return Number(totalInt);
  }

  let fracSum = 0n;
  for (const term of terms) {
    if (term.fracStr.length === 0) {
      continue;
    }
    const shift = maxScale - term.fracStr.length;
    const scaledFrac = shift === 0
      ? BigInt(term.fracStr)
      : BigInt(term.fracStr) * (10n ** BigInt(shift));
    fracSum += scaledFrac * term.unitMs;
  }

  const scale = 10n ** BigInt(maxScale);
  const extraInt = fracSum / scale;
  const remainder = fracSum % scale;
  const rounded = totalInt + extraInt + (remainder * 2n >= scale ? 1n : 0n);

  if (rounded > MAX_SAFE_INTEGER_BIGINT) {
    throw new DurationError("duration out of range");
  }

  return Number(rounded);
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

  for (const unit of UNITS) {
    if (remaining >= unit.ms) {
      const nextRemaining = remaining % unit.ms;
      const count = (remaining - nextRemaining) / unit.ms;
      result += `${count}${unit.name}`;
      remaining = nextRemaining;
      if (remaining === 0) {
        break;
      }
    }
  }

  return result;
}
```

```ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DurationError, formatDuration, parseDuration } from "./duration.ts";

function assertInvalidDuration(input: string): void {
  assert.throws(
    () => parseDuration(input),
    (err: unknown) => {
      assert.ok(err instanceof DurationError, `expected DurationError for ${JSON.stringify(input)}`);
      assert.ok(err instanceof Error);
      assert.equal(err.name, "DurationError");
      assert.equal(err.message, `invalid duration: "${input}"`);
      return true;
    },
  );
}

function assertOutOfRange(input: string): void {
  assert.throws(
    () => parseDuration(input),
    (err: unknown) => {
      assert.ok(err instanceof DurationError, `expected DurationError for ${JSON.stringify(input)}`);
      assert.ok(err instanceof Error);
      assert.equal(err.name, "DurationError");
      assert.equal(err.message, "duration out of range");
      return true;
    },
  );
}

function assertFormatRangeError(value: unknown): void {
  assert.throws(
    () => formatDuration(value as number),
    (err: unknown) => {
      assert.ok(err instanceof RangeError);
      assert.equal(err.message, "ms must be a non-negative safe integer");
      return true;
    },
  );
}

describe("DurationError", () => {
  it("is an instance of DurationError and Error with name DurationError", () => {
    const err = new DurationError("test");
    assert.ok(err instanceof DurationError);
    assert.ok(err instanceof Error);
    assert.equal(err.name, "DurationError");
    assert.equal(err.message, "test");
  });
});

describe("parseDuration", () => {
  it("parses all six units with exact millisecond sizes (Rule 1)", () => {
    assert.equal(parseDuration("1w"), 604800000);
    assert.equal(parseDuration("1d"), 86400000);
    assert.equal(parseDuration("1h"), 3600000);
    assert.equal(parseDuration("1m"), 60000);
    assert.equal(parseDuration("1s"), 1000);
    assert.equal(parseDuration("1ms"), 1);
  });

  it("enforces case-sensitivity on unit names (Rule 1)", () => {
    for (const bad of ["1W", "1D", "1H", "1M", "1S", "1MS", "1Ms", "1mS"]) {
      assertInvalidDuration(bad);
    }
  });

  it("parses single and multi-term durations and decimals (Rules 2, 3)", () => {
    assert.equal(parseDuration("90s"), 90000);
    assert.equal(parseDuration("1.5h"), 5400000);
    assert.equal(parseDuration("007s"), 7000);
    assert.equal(parseDuration("000.500s"), 500);
    assert.equal(parseDuration("0s"), 0);
    assert.equal(parseDuration("0w0d0h0m0s0ms"), 0);
    assert.equal(parseDuration("1w2d3h4m5s6ms"), 604800000 + 2 * 86400000 + 3 * 3600000 + 4 * 60000 + 5000 + 6);
    assert.equal(parseDuration(`${"0".repeat(200)}1ms`), 1);
    assert.equal(parseDuration(`1.${"0".repeat(200)}ms`), 1);
  });

  it("rejects invalid number formats (Rule 3)", () => {
    for (const bad of [
      ".5h",
      "1.h",
      "1.",
      "1..2s",
      "1.2.3s",
      "+1s",
      "-1s",
      "-0s",
      "1e3s",
      "1E3s",
      "1e+3s",
      "1,000s",
      "1_000s",
      "١s",
      "１s",
      "Infinityms",
      "NaNms",
    ]) {
      assertInvalidDuration(bad);
    }
  });

  it("allows only U+0020 spaces around and between terms (Rule 4)", () => {
    assert.equal(parseDuration("1h30m"), 5400000);
    assert.equal(parseDuration("1h 30m"), 5400000);
    assert.equal(parseDuration("   1h   30m   "), 5400000);
    assert.equal(parseDuration(" 1w  2d   3h 4m 5s 6ms "), 788645006);

    for (const bad of [
      "",
      " ",
      "   ",
      "5 m",
      " 5 m ",
      "1h\t30m",
      "\t1h",
      "1h\t",
      "1h\n30m",
      "\n1h",
      "1h\n",
      "1h\r30m",
      "1h\u00a030m",
      "1h\u200030m",
      "1h, 30m",
      "1h,30m",
      "1s\u0000",
      "1s!",
      "1m s",
      "1ms s",
      "1mss",
      "1ms1",
      "1",
      "s",
      "ms",
      "1min",
      "1sec",
      "1y",
    ]) {
      assertInvalidDuration(bad);
    }
  });

  it("enforces strictly descending unit order with no duplicates (Rule 5)", () => {
    assert.equal(parseDuration("1m30ms"), 60030);
    assert.equal(parseDuration("1m 30ms"), 60030);
    assert.equal(parseDuration("1w1ms"), 604800001);

    for (const bad of [
      "30m1h",
      "1h1h",
      "1w1w",
      "1d1w",
      "1s1m",
      "1ms1s",
      "1ms1m",
      "1ms1ms",
      "1h30m1h",
      "1m0m",
    ]) {
      assertInvalidDuration(bad);
    }
  });

  it("sums all terms and rounds once at the end with Math.round semantics (Rule 6)", () => {
    assert.equal(parseDuration("0.5ms"), 1);
    assert.equal(parseDuration("0.4ms"), 0);
    assert.equal(parseDuration("1.4ms"), 1);
    assert.equal(parseDuration("1.5ms"), 2);
    assert.equal(parseDuration("2.5ms"), 3);
    assert.equal(parseDuration("0.0004s 0.4ms"), 1);
    assert.equal(parseDuration("0.0005s 0.5ms"), 1);
    assert.equal(parseDuration("0.00025s 0.25ms"), 1);
    assert.equal(parseDuration("4.0005s"), 4001);
    assert.equal(parseDuration("16.0005s"), 16001);
    assert.equal(Object.is(parseDuration("0s"), 0), true);
  });

  it("handles MAX_SAFE_INTEGER boundary and out-of-range errors (Rules 7, 8)", () => {
    assert.equal(parseDuration("9007199254740991ms"), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("9007199254740991.4ms"), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("9007199254740990.5ms"), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("14892855w 6d 8h 59m 991ms"), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("14892855w 6d 8h 59m 991.4ms"), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("14892855w 6d 8h 59m 0.0004s 991ms"), Number.MAX_SAFE_INTEGER);

    assertOutOfRange("9007199254740992ms");
    assertOutOfRange("9007199254740991.5ms");
    assertOutOfRange("9007199254740991.6ms");
    assertOutOfRange("9007199254740991s");
    assertOutOfRange("14892856w");
    assertOutOfRange(`${"9".repeat(500)}w`);
    assertOutOfRange("14892855w 6d 8h 59m 992ms");
    assertOutOfRange("14892855w 6d 8h 59m 991.5ms");
    assertOutOfRange("14892855w 6d 8h 59m 0.0005s 991ms");

    assertInvalidDuration(`${"9".repeat(50)}w invalid`);
    assertInvalidDuration(`${"9".repeat(50)}w 1w`);
  });

  it("throws TypeError (not DurationError) for non-string inputs (Rule 9)", () => {
    for (const nonString of [
      null,
      undefined,
      0,
      1000,
      true,
      false,
      {},
      [],
      Symbol("1s"),
      new String("1s"),
      10n,
    ]) {
      assert.throws(
        () => parseDuration(nonString as string),
        (err: unknown) => {
          assert.ok(err instanceof TypeError);
          assert.equal(err instanceof DurationError, false);
          return true;
        },
      );
    }
  });
});

describe("formatDuration", () => {
  it("validates non-negative safe integers (Rule 11)", () => {
    for (const bad of [
      -1,
      -1000,
      0.5,
      1.1,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER,
      "100",
      null,
      undefined,
      10n,
      Symbol("0"),
    ]) {
      assertFormatRangeError(bad);
    }
  });

  it("formats zero and non-zero durations canonically (Rules 12, 13)", () => {
    assert.equal(formatDuration(0), "0ms");
    assert.equal(formatDuration(-0), "0ms");
    assert.equal(formatDuration(1), "1ms");
    assert.equal(formatDuration(999), "999ms");
    assert.equal(formatDuration(1000), "1s");
    assert.equal(formatDuration(1001), "1s1ms");
    assert.equal(formatDuration(60000), "1m");
    assert.equal(formatDuration(3600000), "1h");
    assert.equal(formatDuration(5400000), "1h30m");
    assert.equal(formatDuration(86400000), "1d");
    assert.equal(formatDuration(90061001), "1d1h1m1s1ms");
    assert.equal(formatDuration(604800000), "1w");
    assert.equal(formatDuration(604800001), "1w1ms");
    assert.equal(formatDuration(Number.MAX_SAFE_INTEGER), "14892855w6d8h59m991ms");
  });

  it("round-trips with parseDuration across representative and boundary values (Rule 14)", () => {
    const samples = [
      0,
      1,
      2,
      999,
      1000,
      1001,
      59999,
      60000,
      60001,
      3599999,
      3600000,
      5400000,
      86399999,
      86400000,
      90061001,
      604799999,
      604800000,
      604800001,
      14892855 * 604800000 - 1,
      14892855 * 604800000,
      Number.MAX_SAFE_INTEGER - 1,
      Number.MAX_SAFE_INTEGER,
    ];

    for (const ms of samples) {
      const formatted = formatDuration(ms);
      assert.equal(parseDuration(formatted), ms, `round-trip failed for ${ms} (${formatted})`);
    }

    let state = 123456789n;
    const mod = 9007199254740992n;
    for (let i = 0; i < 1000; i++) {
      state = (state * 6364136223846793005n + 1442695040888963407n) % mod;
      const ms = Number(state);
      assert.equal(parseDuration(formatDuration(ms)), ms);
    }
  });
});
```

Verification:
- Ran `node --test` (Node v26.12.0 native TypeScript type stripping) against scratch copies [duration.ts](duration.ts) and [duration.test.ts](duration.test.ts): 13/13 tests passed across 3 suites.
- Verified direct dynamic `import()` of [duration.ts](duration.ts) exports exactly `['DurationError', 'formatDuration', 'parseDuration']`.
- `tsc` is not installed in this environment, so static TypeScript typechecking was not run.
