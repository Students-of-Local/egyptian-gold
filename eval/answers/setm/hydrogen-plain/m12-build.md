Implemented the pure TypeScript duration module (`DurationError`, `parseDuration`, and `formatDuration`) and verified it with a `node:test` suite.

```ts
/** Error thrown when a duration string is invalid or exceeds Number.MAX_SAFE_INTEGER. */
export class DurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DurationError";
  }
}

const UNITS = [
  ["w", 604800000],
  ["d", 86400000],
  ["h", 3600000],
  ["m", 60000],
  ["s", 1000],
  ["ms", 1],
] as const;

const UNIT_INFO = new Map(
  UNITS.map(([unit, size], index) => [unit, { index, size }]),
);

function isAsciiDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

/** Parse a human-readable duration string into a rounded whole number of milliseconds. */
export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("duration must be a string");
  }

  const len = input.length;
  let i = 0;

  while (i < len && input.charCodeAt(i) === 32) {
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

    if (i < len && input.charCodeAt(i) === 46) {
      i++;
      const fracStart = i;
      while (i < len && isAsciiDigit(input.charCodeAt(i))) {
        i++;
      }
      if (i === fracStart) {
        throw new DurationError(`invalid duration: "${input}"`);
      }
    }

    const numStr = input.slice(numStart, i);

    const unitStart = i;
    while (i < len) {
      const code = input.charCodeAt(i);
      if (code < 97 || code > 122) break;
      i++;
    }

    const unitInfo = UNIT_INFO.get(input.slice(unitStart, i));
    if (!unitInfo || unitInfo.index <= lastUnitIndex) {
      throw new DurationError(`invalid duration: "${input}"`);
    }
    lastUnitIndex = unitInfo.index;

    total += Number(numStr) * unitInfo.size;

    while (i < len && input.charCodeAt(i) === 32) {
      i++;
    }
  }

  const rounded = Math.round(total);
  if (rounded > Number.MAX_SAFE_INTEGER) {
    throw new DurationError("duration out of range");
  }

  return rounded;
}

/** Format a non-negative safe integer millisecond count into canonical largest-first units. */
export function formatDuration(ms: number): string {
  if (!Number.isSafeInteger(ms) || ms < 0) {
    throw new RangeError("ms must be a non-negative safe integer");
  }

  if (ms === 0) {
    return "0ms";
  }

  let remaining = ms;
  let out = "";

  for (const [unit, size] of UNITS) {
    if (remaining >= size) {
      // Compute quotient via exact remainder to avoid float64 rounding drift near MAX_SAFE_INTEGER.
      const rem = remaining % size;
      const count = (remaining - rem) / size;
      out += `${count}${unit}`;
      remaining = rem;
      if (remaining === 0) break;
    }
  }

  return out;
}
```

```ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DurationError, parseDuration, formatDuration } from "./duration.ts";

describe("DurationError", () => {
  it("is an Error with name DurationError", () => {
    const err = new DurationError("boom");
    assert.equal(err instanceof Error, true);
    assert.equal(err instanceof DurationError, true);
    assert.equal(err.name, "DurationError");
    assert.equal(err.message, "boom");
  });
});

describe("parseDuration", () => {
  it("parses all units with exact sizes", () => {
    assert.equal(parseDuration("1w"), 604800000);
    assert.equal(parseDuration("1d"), 86400000);
    assert.equal(parseDuration("1h"), 3600000);
    assert.equal(parseDuration("1m"), 60000);
    assert.equal(parseDuration("1s"), 1000);
    assert.equal(parseDuration("1ms"), 1);
  });

  it("parses combined terms with or without spaces", () => {
    assert.equal(parseDuration("1h30m"), 5400000);
    assert.equal(parseDuration("1h 30m"), 5400000);
    assert.equal(parseDuration("  1w   2d  3h 4m 5s 6ms  "), 788645006);
    assert.equal(parseDuration("1m30ms"), 60030);
    assert.equal(parseDuration("1d1h1m1s1ms"), 90061001);
  });

  it("supports leading zeros, decimals, and zero durations", () => {
    assert.equal(parseDuration("007s"), 7000);
    assert.equal(parseDuration("0s"), 0);
    assert.equal(parseDuration("0w0d0h0m0s0ms"), 0);
    assert.equal(parseDuration("1.5h"), 5400000);
    assert.equal(parseDuration("0.5ms"), 1);
    assert.equal(parseDuration("1.4ms"), 1);
    assert.equal(parseDuration("0.4ms"), 0);
    assert.equal(parseDuration("0.0004s 0.4ms"), 1);
  });

  it("handles MAX_SAFE_INTEGER boundary", () => {
    assert.equal(
      parseDuration(`${Number.MAX_SAFE_INTEGER}ms`),
      Number.MAX_SAFE_INTEGER,
    );
    assert.throws(
      () => parseDuration(`${Number.MAX_SAFE_INTEGER + 1}ms`),
      (err: unknown) =>
        err instanceof DurationError &&
        err instanceof Error &&
        err.name === "DurationError" &&
        err.message === "duration out of range",
    );
    assert.throws(
      () => parseDuration("999999999w"),
      (err: unknown) =>
        err instanceof DurationError && err.message === "duration out of range",
    );
  });

  it("validates syntax and order before range check", () => {
    const bad = "999999999w 1w";
    assert.throws(
      () => parseDuration(bad),
      (err: unknown) =>
        err instanceof DurationError &&
        err.message === `invalid duration: "${bad}"`,
    );
  });

  it("rejects invalid strings with exact DurationError message", () => {
    const invalidInputs = [
      "",
      "   ",
      " 5 m ",
      "30m1h",
      "1h1h",
      "1ms30s",
      "1H",
      "1MS",
      "1Ms",
      "1mS",
      "+1s",
      "-1s",
      "1e3s",
      "1E3s",
      "1,000s",
      "1_000s",
      ".5h",
      "1.h",
      "1..2h",
      "1.2.3h",
      "5",
      "ms",
      "\t1s",
      "1s\n",
      "1h\t30m",
      "1h,30m",
      "\u00a01s",
      "1sec",
      "1mss",
      "1constructor",
    ];

    for (const input of invalidInputs) {
      assert.throws(
        () => parseDuration(input),
        (err: unknown) =>
          err instanceof DurationError &&
          err instanceof Error &&
          err.name === "DurationError" &&
          err.message === `invalid duration: "${input}"`,
        `Expected DurationError for ${JSON.stringify(input)}`,
      );
    }
  });

  it("throws TypeError (not DurationError) for non-string input", () => {
    for (const value of [null, undefined, 100, {}, [], new String("1s"), true]) {
      assert.throws(
        () => parseDuration(value as unknown as string),
        (err: unknown) =>
          err instanceof TypeError && !(err instanceof DurationError),
      );
    }
  });
});

describe("formatDuration", () => {
  it("formats zero and representative durations", () => {
    assert.equal(formatDuration(0), "0ms");
    assert.equal(formatDuration(-0), "0ms");
    assert.equal(formatDuration(5400000), "1h30m");
    assert.equal(formatDuration(90061001), "1d1h1m1s1ms");
    assert.equal(formatDuration(604800000), "1w");
    assert.equal(formatDuration(60030), "1m30ms");
  });

  it("throws RangeError with exact message for invalid numbers", () => {
    const invalidValues = [
      -1,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER,
      "100" as unknown as number,
      null as unknown as number,
      undefined as unknown as number,
    ];

    for (const value of invalidValues) {
      assert.throws(
        () => formatDuration(value),
        (err: unknown) =>
          err instanceof RangeError &&
          err.message === "ms must be a non-negative safe integer",
      );
    }
  });

  it("round-trips valid durations including boundary values", () => {
    const values = [
      0,
      1,
      999,
      1000,
      1001,
      59999,
      60000,
      60030,
      3599999,
      3600000,
      5400000,
      86399999,
      86400000,
      90061001,
      604799999,
      604800000,
      Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER - 1,
      14892855 * 604800000 - 1,
    ];

    for (const ms of values) {
      assert.equal(parseDuration(formatDuration(ms)), ms);
    }
  });
});
```

Checks: ran `node --test` against scratch copies ([duration.ts](duration.ts) and [duration.test.ts](duration.test.ts)) on Node v26.12.0; all 11 tests across 3 suites passed. `tsc` is not installed in this environment, so TypeScript type-checking was not run.
