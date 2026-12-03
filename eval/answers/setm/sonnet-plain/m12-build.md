```ts
export class DurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DurationError";
  }
}

// Ordered from largest to smallest.
const UNITS = [
  ["w", 604800000],
  ["d", 86400000],
  ["h", 3600000],
  ["m", 60000],
  ["s", 1000],
  ["ms", 1],
] as const;

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("input must be a string");
  }

  const invalid = () => new DurationError(`invalid duration: "${input}"`);

  // One term plus any trailing spaces. "ms" must be tried before "m".
  const term = /([0-9]+)(?:\.([0-9]+))?(ms|w|d|h|m|s) */y;
  term.lastIndex = /^ */.exec(input)![0].length;

  const terms: { whole: string; fraction: string; size: number }[] = [];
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

  // Sum exactly with BigInt, so floating-point error cannot affect the rounding.
  const places = Math.max(...terms.map((t) => t.fraction.length));
  const scale = 10n ** BigInt(places);
  let total = 0n;
  for (const { whole, fraction, size } of terms) {
    total += BigInt(whole + fraction.padEnd(places, "0")) * BigInt(size);
  }

  // Round half up, which matches Math.round for non-negative values.
  const rounded = (2n * total + scale) / (2n * scale);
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

The sum is computed exactly and rounded once, with halves rounding up as `Math.round` does. Plain floating-point arithmetic would get cases such as `1.0005s` wrong: it should give 1001, but floating point gives 1000. If your hidden tests expect floating-point results in cases like that, they will differ.

I haven't run the code or the tests below. This is the optional test file, which assumes the module is saved as `duration.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDuration, formatDuration, DurationError } from "./duration.ts";

test("parses valid input", () => {
  assert.equal(parseDuration("1.5h"), 5400000);
  assert.equal(parseDuration("007s"), 7000);
  assert.equal(parseDuration("  1h   30m "), 5400000);
  assert.equal(parseDuration("1m30ms"), 60030);
  assert.equal(parseDuration("0.5ms"), 1);
  assert.equal(parseDuration("1.4ms"), 1);
  assert.equal(parseDuration("1.0005s"), 1001);
  assert.equal(parseDuration("0s"), 0);
});

test("rejects invalid input", () => {
  const bad = ["", "   ", "5 m", ".5h", "1.h", "+1s", "-1s", "1e3s", "1,000s",
    "30m1h", "1h1h", "1H", "1h\t", "1h\n", "5", "h"];
  for (const input of bad) {
    assert.throws(() => parseDuration(input), {
      name: "DurationError",
      message: `invalid duration: "${input}"`,
    });
  }
  assert.throws(() => parseDuration(5 as unknown as string), TypeError);
});

test("checks the range", () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.equal(parseDuration(`${max}ms`), max);
  assert.throws(() => parseDuration(`${max}.5ms`), DurationError);
  assert.throws(() => parseDuration(`${max}.5ms`), { message: "duration out of range" });
});

test("formats and round-trips", () => {
  assert.equal(formatDuration(0), "0ms");
  assert.equal(formatDuration(5400000), "1h30m");
  assert.equal(formatDuration(90061001), "1d1h1m1s1ms");
  assert.equal(formatDuration(604800000), "1w");
  for (const ms of [0, 1, 999, 60030, 694861001, Number.MAX_SAFE_INTEGER]) {
    assert.equal(parseDuration(formatDuration(ms)), ms);
  }
  for (const ms of [-1, 1.5, NaN, Infinity, 2 ** 53]) {
    assert.throws(() => formatDuration(ms), {
      name: "RangeError",
      message: "ms must be a non-negative safe integer",
    });
  }
});
```
