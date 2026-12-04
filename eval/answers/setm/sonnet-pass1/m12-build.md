```ts
export class DurationError extends Error {
  name = "DurationError";
}

// Ordered from largest to smallest.
const UNITS: ReadonlyArray<readonly [string, number]> = [
  ["w", 604800000],
  ["d", 86400000],
  ["h", 3600000],
  ["m", 60000],
  ["s", 1000],
  ["ms", 1],
];

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("input must be a string");
  }

  const invalid = () => new DurationError(`invalid duration: "${input}"`);
  // Sticky: each match must start exactly where the previous one ended.
  const term = /([0-9]+)(?:\.([0-9]+))?(ms|w|d|h|m|s) */y;
  const terms: { whole: string; fraction: string; size: number }[] = [];

  let start = 0;
  while (input[start] === " ") start++;
  term.lastIndex = start;

  let previousRank = -1;
  do {
    const match = term.exec(input);
    if (match === null) throw invalid();
    const [, whole, fraction = "", unit] = match;
    const rank = UNITS.findIndex(([name]) => name === unit);
    if (rank <= previousRank) throw invalid();
    previousRank = rank;
    terms.push({ whole, fraction, size: UNITS[rank][1] });
  } while (term.lastIndex < input.length);

  // Sum as exact scaled integers. Floating point would round 1.0005s down.
  const places = Math.max(...terms.map(({ fraction }) => fraction.length));
  const scale = 10n ** BigInt(places);
  let total = 0n;
  for (const { whole, fraction, size } of terms) {
    total += BigInt(whole + fraction.padEnd(places, "0")) * BigInt(size);
  }

  // Same result as Math.round on the exact non-negative sum: halves go up.
  const rounded = (total * 2n + scale) / (scale * 2n);
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DurationError("duration out of range");
  }
  return Number(rounded);
}

export function formatDuration(ms: number): string {
  if (!Number.isSafeInteger(ms) || ms < 0) {
    throw new RangeError("ms must be a non-negative safe integer");
  }
  if (ms === 0) return "0ms";

  let rest = ms;
  let output = "";
  for (const [unit, size] of UNITS) {
    const remainder = rest % size;
    const count = (rest - remainder) / size;
    if (count > 0) output += `${count}${unit}`;
    rest = remainder;
  }
  return output;
}
```

Tests, assuming the module is saved as `duration.ts`:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { DurationError, formatDuration, parseDuration } from "./duration.ts";

test("parses valid input", () => {
  const cases: [string, number][] = [
    ["007s", 7000],
    ["  1h30m  ", 5400000],
    ["1h   30m", 5400000],
    ["1.5h", 5400000],
    ["1m30ms", 60030],
    ["0s", 0],
    ["0.5ms", 1],
    ["1.4ms", 1],
    ["1.0005s", 1001],
    ["0.0004s0.4ms", 1],
    ["9007199254740991.4ms", Number.MAX_SAFE_INTEGER],
  ];
  for (const [input, expected] of cases) {
    assert.equal(parseDuration(input), expected, input);
  }
});

test("rejects invalid strings with the original input", () => {
  const inputs = [
    "", "   ", " 5 m ", "5", "h", "-1s", "+1s", "1e3s", "1,000s", ".5h",
    "1.h", "1H", "1h\t", "1h\n", "1h,30m", "\u00a01h", "30m1h", "1h1h",
    "1ms1s", "1m s", "\u0661s",
  ];
  for (const input of inputs) {
    assert.throws(() => parseDuration(input), (error: unknown) => {
      assert.ok(error instanceof DurationError);
      assert.ok(error instanceof Error);
      assert.equal(error.name, "DurationError");
      assert.equal(error.message, `invalid duration: "${input}"`);
      return true;
    });
  }
});

test("rejects totals above the safe integer range", () => {
  for (const input of ["9007199254740992ms", "9007199254740991.5ms"]) {
    assert.throws(() => parseDuration(input), {
      name: "DurationError",
      message: "duration out of range",
    });
  }
});

test("rejects non-strings with TypeError", () => {
  for (const input of [5, null, undefined, {}]) {
    assert.throws(() => parseDuration(input as string), TypeError);
  }
});

test("formats and round trips", () => {
  assert.equal(formatDuration(0), "0ms");
  assert.equal(formatDuration(5400000), "1h30m");
  assert.equal(formatDuration(90061001), "1d1h1m1s1ms");
  assert.equal(formatDuration(604800000), "1w");
  for (const ms of [0, 1, 999, 1000, 604799999, Number.MAX_SAFE_INTEGER]) {
    assert.equal(parseDuration(formatDuration(ms)), ms);
  }
});

test("rejects invalid numbers", () => {
  for (const ms of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => formatDuration(ms), {
      name: "RangeError",
      message: "ms must be a non-negative safe integer",
    });
  }
});
```

I haven't run, typechecked or saved this code: this session has no tool for running commands.

Rule 6 is applied to the exact decimal sum using `BigInt`, with the same half-up behavior as `Math.round`. A hidden test that expects floating-point artifacts, such as `1.0005s` giving 1000, would disagree.
