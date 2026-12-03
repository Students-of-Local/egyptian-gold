Untested: I had no way to run code in this session, so neither block has been executed.

The parser does its arithmetic with exact whole numbers (`BigInt`) and rounds once at the end. Ordinary decimal numbers can't hold some values exactly, so an input like `1.0005s` could round the wrong way. With exact arithmetic, `.5` always rounds up, which is what `Math.round` would give on the exact value (rule 6). Range is checked before converting back to a number (rule 8). `formatDuration` uses `%` to get exact counts. Plain division can round up near 2^53 and give a count one too high.

```ts
// duration.ts
export class DurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DurationError";
  }
}

const UNITS: ReadonlyArray<readonly [string, number]> = [
  ["w", 604800000],
  ["d", 86400000],
  ["h", 3600000],
  ["m", 60000],
  ["s", 1000],
  ["ms", 1],
];

function unitIndex(unit: string): number {
  for (let i = 0; i < UNITS.length; i++) {
    if (UNITS[i][0] === unit) return i;
  }
  return -1;
}

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("input must be a string");
  }
  const invalid = (): DurationError =>
    new DurationError(`invalid duration: "${input}"`);

  // \d without the u flag matches ASCII digits only. "ms" is tried before "m".
  const term = /(\d+)(?:\.(\d+))?(ms|w|d|h|m|s)/y;
  const n = input.length;
  let pos = 0;
  while (pos < n && input.charCodeAt(pos) === 32) pos++;
  if (pos === n) throw invalid();

  let lastIndex = -1;
  let scaled = 0n; // exact total, multiplied by 10^scale
  let scale = 0;

  while (pos < n) {
    term.lastIndex = pos;
    const match = term.exec(input);
    if (match === null) throw invalid();

    const idx = unitIndex(match[3]);
    if (idx <= lastIndex) throw invalid();
    lastIndex = idx;

    const frac = match[2] ?? "";
    let value = BigInt(match[1] + frac) * BigInt(UNITS[idx][1]);
    if (frac.length > scale) {
      scaled *= 10n ** BigInt(frac.length - scale);
      scale = frac.length;
    } else if (frac.length < scale) {
      value *= 10n ** BigInt(scale - frac.length);
    }
    scaled += value;

    pos = term.lastIndex;
    while (pos < n && input.charCodeAt(pos) === 32) pos++;
  }

  // Round half up (same as Math.round for non-negative values), once, exactly.
  const denom = 10n ** BigInt(scale);
  const rounded = (2n * scaled + denom) / (2n * denom);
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
  let out = "";
  for (const [unit, size] of UNITS) {
    const remainder = rest % size;
    const count = (rest - remainder) / size; // exact: numerator is a multiple of size
    if (count > 0) out += `${count}${unit}`;
    rest = remainder;
  }
  return out;
}
```

```ts
// duration.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDuration, formatDuration, DurationError } from "./duration.ts";

const invalidMsg = (s: string) => ({ name: "DurationError", message: `invalid duration: "${s}"` });

test("parses valid inputs", () => {
  assert.equal(parseDuration("90s"), 90000);
  assert.equal(parseDuration("1.5h"), 5400000);
  assert.equal(parseDuration("007s"), 7000);
  assert.equal(parseDuration("1h30m"), 5400000);
  assert.equal(parseDuration("  1h   30m  "), 5400000);
  assert.equal(parseDuration("1m30ms"), 60030);
  assert.equal(parseDuration("0.5ms"), 1);
  assert.equal(parseDuration("1.4ms"), 1);
  assert.equal(parseDuration("0s"), 0);
  assert.equal(parseDuration("1w1d1h1m1s1ms"), 694861001);
});

test("rejects invalid inputs with exact message", () => {
  for (const s of ["", "   ", " 5 m ", "5 m", ".5h", "1.h", "+1s", "-1s", "1e3s",
    "1,000s", "30m1h", "1h1h", "1H", "1h\t30m", "1h,30m", "1h\n", "5", "s", "1x", "1hh"]) {
    assert.throws(() => parseDuration(s), invalidMsg(s));
  }
});

test("out of range", () => {
  assert.throws(() => parseDuration("99999999999999999w"),
    { name: "DurationError", message: "duration out of range" });
  assert.equal(parseDuration(`${Number.MAX_SAFE_INTEGER}ms`), Number.MAX_SAFE_INTEGER);
});

test("non-string throws TypeError, not DurationError", () => {
  assert.throws(() => parseDuration(5 as unknown as string), (e: unknown) =>
    e instanceof TypeError && !(e instanceof DurationError));
});

test("DurationError shape", () => {
  try { parseDuration("x"); assert.fail(); } catch (e) {
    assert.ok(e instanceof DurationError);
    assert.ok(e instanceof Error);
    assert.equal((e as Error).name, "DurationError");
  }
});

test("formatDuration", () => {
  assert.equal(formatDuration(0), "0ms");
  assert.equal(formatDuration(5400000), "1h30m");
  assert.equal(formatDuration(90061001), "1d1h1m1s1ms");
  assert.equal(formatDuration(604800000), "1w");
  for (const bad of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => formatDuration(bad),
      { name: "RangeError", message: "ms must be a non-negative safe integer" });
  }
});

test("round trip", () => {
  const samples = [0, 1, 999, 1000, 59999, 60000, 3599999, 86399999, 604799999,
    Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1];
  for (let i = 0; i < 2000; i++) samples.push(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
  for (const ms of samples) assert.equal(parseDuration(formatDuration(ms)), ms);
});
```

The implementation uses only syntax that Node 24 can strip directly (no enums or parameter properties). To run the tests, use `node --test duration.test.ts`.
