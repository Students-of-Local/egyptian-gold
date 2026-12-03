Implemented `DurationError`, `parseDuration`, and `formatDuration` as a pure TypeScript module with no dependencies or top-level side effects.

```ts
const UNITS = [
  { name: "w", ms: 604_800_000 },
  { name: "d", ms: 86_400_000 },
  { name: "h", ms: 3_600_000 },
  { name: "m", ms: 60_000 },
  { name: "s", ms: 1_000 },
  { name: "ms", ms: 1 },
] as const;

const SPACE_CODE = 32;
const DOT_CODE = 46;
const ZERO_CODE = 48;
const NINE_CODE = 57;

interface UnitMatch {
  readonly unitIndex: number;
  readonly ms: number;
  readonly nextIndex: number;
}

export class DurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DurationError";
  }
}

function isAsciiDigit(code: number): boolean {
  return code >= ZERO_CODE && code <= NINE_CODE;
}

function matchUnit(input: string, index: number): UnitMatch | null {
  let bestIndex = -1;
  let bestLen = 0;

  for (let u = 0; u < UNITS.length; u++) {
    const unit = UNITS[u];
    if (unit && unit.name.length > bestLen && input.startsWith(unit.name, index)) {
      bestIndex = u;
      bestLen = unit.name.length;
    }
  }

  if (bestIndex === -1) {
    return null;
  }

  const matched = UNITS[bestIndex];
  if (!matched) {
    return null;
  }

  return { unitIndex: bestIndex, ms: matched.ms, nextIndex: index + bestLen };
}

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("duration input must be a string");
  }

  const len = input.length;
  let i = 0;

  while (i < len && input.charCodeAt(i) === SPACE_CODE) {
    i++;
  }

  if (i === len) {
    throw new DurationError(`invalid duration: "${input}"`);
  }

  let total = 0;
  let prevUnitIndex = -1;

  while (i < len) {
    const numStart = i;
    if (!isAsciiDigit(input.charCodeAt(i))) {
      throw new DurationError(`invalid duration: "${input}"`);
    }
    while (i < len && isAsciiDigit(input.charCodeAt(i))) {
      i++;
    }

    if (i < len && input.charCodeAt(i) === DOT_CODE) {
      i++;
      if (i >= len || !isAsciiDigit(input.charCodeAt(i))) {
        throw new DurationError(`invalid duration: "${input}"`);
      }
      while (i < len && isAsciiDigit(input.charCodeAt(i))) {
        i++;
      }
    }

    const numEnd = i;
    if (i >= len) {
      throw new DurationError(`invalid duration: "${input}"`);
    }

    const unit = matchUnit(input, i);
    if (unit === null || unit.unitIndex <= prevUnitIndex) {
      throw new DurationError(`invalid duration: "${input}"`);
    }

    prevUnitIndex = unit.unitIndex;
    i = unit.nextIndex;

    const value = Number(input.slice(numStart, numEnd));
    total += value * unit.ms;

    while (i < len && input.charCodeAt(i) === SPACE_CODE) {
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

  for (const unit of UNITS) {
    if (remaining >= unit.ms) {
      const rem = remaining % unit.ms;
      const count = (remaining - rem) / unit.ms;
      result += `${count}${unit.name}`;
      remaining = rem;
    }
  }

  return result;
}
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { DurationError, formatDuration, parseDuration } from "./duration.ts";

function assertInvalidDuration(input: string): void {
  assert.throws(
    () => parseDuration(input),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.ok(err instanceof DurationError);
      assert.equal(err.name, "DurationError");
      assert.equal(err.message, `invalid duration: "${input}"`);
      return true;
    },
  );
}

test("Rule 1: unit sizes and case sensitivity", () => {
  assert.equal(parseDuration("1w"), 604_800_000);
  assert.equal(parseDuration("1d"), 86_400_000);
  assert.equal(parseDuration("1h"), 3_600_000);
  assert.equal(parseDuration("1m"), 60_000);
  assert.equal(parseDuration("1s"), 1_000);
  assert.equal(parseDuration("1ms"), 1);

  for (const bad of ["1W", "1D", "1H", "1M", "1S", "1MS", "1Ms", "1mS", "1mS0s"]) {
    assertInvalidDuration(bad);
  }
});

test("Rule 2 & 3: number formats and terms", () => {
  assert.equal(parseDuration("90s"), 90_000);
  assert.equal(parseDuration("1.5h"), 5_400_000);
  assert.equal(parseDuration("007s"), 7_000);
  assert.equal(parseDuration("00.500s"), 500);
  assert.equal(parseDuration("0s"), 0);
  assert.equal(parseDuration("0.0ms"), 0);

  for (const bad of [
    "+1s",
    "-1s",
    "-0s",
    "+0s",
    "1e3s",
    "1E3s",
    "1,000s",
    "1_000s",
    ".5h",
    "1.h",
    "1.",
    "1",
    "1.2.3s",
    "١s",
  ]) {
    assertInvalidDuration(bad);
  }
});

test("Rule 4: space handling and forbidden characters", () => {
  assert.equal(parseDuration("1h30m"), 5_400_000);
  assert.equal(parseDuration("1h 30m"), 5_400_000);
  assert.equal(parseDuration("  1h   30m  "), 5_400_000);
  assert.equal(parseDuration("   1s   "), 1_000);

  for (const bad of [
    "5 m",
    " 5 m ",
    "\t1s",
    "1s\t",
    "1h\t30m",
    "1s\n",
    "1s\r",
    "1h\u00a030m",
    "1h,30m",
    "1h+30m",
    "1h-30m",
    "1s!",
  ]) {
    assertInvalidDuration(bad);
  }
});

test("Rule 5: unit ordering and uniqueness", () => {
  assert.equal(parseDuration("1w2d3h4m5s6ms"), 604_800_000 + 2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5_000 + 6);
  assert.equal(parseDuration("1m30ms"), 60_030);
  assert.equal(parseDuration("1m1ms"), 60_001);

  for (const bad of ["30m1h", "1h1h", "1ms30m", "1s1m", "1m1m", "1mss", "1mm", "1mms", "1d1w"]) {
    assertInvalidDuration(bad);
  }
});

test("Rule 6: sum then round once with Math.round", () => {
  assert.equal(parseDuration("0.5ms"), 1);
  assert.equal(parseDuration("1.4ms"), 1);
  assert.equal(parseDuration("0.4ms"), 0);
  assert.equal(parseDuration("0.0004s 0.4ms"), 1);
  assert.equal(parseDuration("0.0004s 0.1ms"), 1);
  assert.equal(parseDuration("0w0d0h0m0s0ms"), 0);
});

test("Rule 7: empty and whitespace-only strings", () => {
  assertInvalidDuration("");
  assertInvalidDuration(" ");
  assertInvalidDuration("     ");
});

test("Rule 8: overflow and validation precedence", () => {
  assert.equal(parseDuration("9007199254740991ms"), Number.MAX_SAFE_INTEGER);
  assert.equal(parseDuration("14892855w6d8h59m991ms"), Number.MAX_SAFE_INTEGER);

  for (const overflow of [
    "9007199254740992ms",
    "9007199254740991s",
    "14892855w6d8h59m992ms",
    `${"9".repeat(400)}s`,
  ]) {
    assert.throws(
      () => parseDuration(overflow),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.ok(err instanceof DurationError);
        assert.equal(err.name, "DurationError");
        assert.equal(err.message, "duration out of range");
        return true;
      },
    );
  }

  assertInvalidDuration("99999999999999999w 1x");
  assertInvalidDuration("99999999999999999w 1w");
});

test("Rule 9 & 10: non-string input throws TypeError, not DurationError", () => {
  for (const nonString of [undefined, null, 0, 100, true, {}, [], new String("1s")]) {
    assert.throws(
      () => parseDuration(nonString as unknown as string),
      (err: unknown) => {
        assert.ok(err instanceof TypeError);
        assert.equal(err instanceof DurationError, false);
        return true;
      },
    );
  }
});

test("Rule 11, 12, 13: formatDuration validation and formatting", () => {
  assert.equal(formatDuration(0), "0ms");
  assert.equal(formatDuration(-0), "0ms");
  assert.equal(formatDuration(1), "1ms");
  assert.equal(formatDuration(5_400_000), "1h30m");
  assert.equal(formatDuration(90_061_001), "1d1h1m1s1ms");
  assert.equal(formatDuration(604_800_000), "1w");
  assert.equal(formatDuration(Number.MAX_SAFE_INTEGER), "14892855w6d8h59m991ms");

  for (const bad of [-1, 0.5, 1.1, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, "0", null, undefined]) {
    assert.throws(
      () => formatDuration(bad as unknown as number),
      (err: unknown) => {
        assert.ok(err instanceof RangeError);
        assert.equal(err.message, "ms must be a non-negative safe integer");
        return true;
      },
    );
  }
});

test("Rule 14: round trip", () => {
  const samples = [
    0,
    1,
    999,
    1_000,
    1_001,
    60_000,
    60_030,
    3_600_000,
    5_400_000,
    86_400_000,
    90_061_001,
    604_800_000,
    604_800_000 * 14_892_855 - 1,
    Number.MAX_SAFE_INTEGER - 1,
    Number.MAX_SAFE_INTEGER,
  ];

  for (const ms of samples) {
    assert.equal(parseDuration(formatDuration(ms)), ms);
  }
});
```

Files written in scratch (the workspace was left unchanged):
- [duration.ts](duration.ts) exporting `DurationError`, `parseDuration`, and `formatDuration`.
- [duration.test.ts](duration.test.ts) with 10 `node:test` cases.

Checks run on Node `v26.12.0`:
- `node --test duration.test.ts`: 10 passed, 0 failed.
- `node -e 'import("duration.ts").then(m => console.log(Object.keys(m).sort()))'`: printed `['DurationError', 'formatDuration', 'parseDuration']`.
- Static typecheck (`tsc`) and linter (`eslint`) could not run because neither binary is installed in this environment.
