My test value was wrong (15000w is only about 9.07e12). I'm switching it to 15000000w, which is above the limit.
Below is the module. All 7 test groups in the second block pass when I run `node --test duration.test.ts` directly on the `.ts` files. My machine has Node v26.12.0, not Node 24, so I haven't run it on 24. It only uses TypeScript syntax that Node can strip without a build step (no enums, parameter properties or `override`), so it should import the same way there.

```ts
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

  // "ms" is listed before "m" so the longer unit wins.
  const term = /(\d+(?:\.\d+)?)(ms|w|d|h|m|s)/y;
  const len = input.length;
  let pos = 0;
  let lastIndex = -1;
  let total = 0;
  let terms = 0;

  while (true) {
    while (pos < len && input.charCodeAt(pos) === 0x20) pos++;
    if (pos >= len) break;
    term.lastIndex = pos;
    const match = term.exec(input);
    if (match === null) throw invalid();
    const index = unitIndex(match[2]);
    if (index <= lastIndex) throw invalid();
    lastIndex = index;
    total += Number(match[1]) * UNITS[index][1];
    terms++;
    pos = term.lastIndex;
  }

  if (terms === 0) throw invalid();
  const rounded = Math.round(total);
  if (!(rounded <= Number.MAX_SAFE_INTEGER)) {
    throw new DurationError("duration out of range");
  }
  return rounded;
}

export function formatDuration(ms: number): string {
  if (!Number.isSafeInteger(ms) || ms < 0) {
    throw new RangeError("ms must be a non-negative safe integer");
  }
  if (ms === 0) return "0ms";
  let rest = ms;
  let out = "";
  for (const [unit, size] of UNITS) {
    const count = Math.floor(rest / size);
    if (count > 0) {
      out += `${count}${unit}`;
      rest -= count * size;
    }
  }
  return out;
}
```

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { DurationError, parseDuration, formatDuration } from "./duration.ts";

test("parses valid durations", () => {
  const cases: Array<[string, number]> = [
    ["90s", 90000],
    ["1.5h", 5400000],
    ["007s", 7000],
    ["1h30m", 5400000],
    ["1h 30m", 5400000],
    ["  1h   30m  ", 5400000],
    ["1m30ms", 60030],
    ["0.5ms", 1],
    ["1.4ms", 1],
    ["0s", 0],
    ["1w1d1h1m1s1ms", 694861001],
    ["1d1h1m1s1ms", 90061001],
    ["0.1s0.4ms", 100],
  ];
  for (const [input, expected] of cases) {
    assert.equal(parseDuration(input), expected, input);
  }
});

test("rejects invalid durations with exact message", () => {
  const bad = [
    "", "   ", "5 m", " 5 m ", "30m1h", "1h1h", "1H", "1Ms", ".5h", "1.h",
    "+1s", "-1s", "1e3ms", "1,000s", "1h,30m", "1h\t30m", "1h\n", "\t1h",
    "5", "m", "1x", "1mss", "1s1ms1ms", "1h 1.5", "1\u00a0h", "1h\u00a0",
    "١s",
  ];
  for (const input of bad) {
    assert.throws(
      () => parseDuration(input),
      (err: unknown) =>
        err instanceof DurationError &&
        err instanceof Error &&
        err.name === "DurationError" &&
        err.message === `invalid duration: "${input}"`,
      JSON.stringify(input),
    );
  }
});

test("out of range", () => {
  for (const input of ["9007199254740992ms", "15000000w", "9".repeat(400) + "w"]) {
    assert.throws(
      () => parseDuration(input),
      (err: unknown) =>
        err instanceof DurationError &&
        err.name === "DurationError" &&
        err.message === "duration out of range",
    );
  }
  assert.equal(parseDuration("9007199254740991ms"), Number.MAX_SAFE_INTEGER);
});

test("non-string input throws TypeError, not DurationError", () => {
  for (const value of [undefined, null, 5, {}, ["1s"]]) {
    assert.throws(
      () => parseDuration(value as unknown as string),
      (err: unknown) => err instanceof TypeError && !(err instanceof DurationError),
    );
  }
});

test("formats durations", () => {
  assert.equal(formatDuration(0), "0ms");
  assert.equal(formatDuration(5400000), "1h30m");
  assert.equal(formatDuration(90061001), "1d1h1m1s1ms");
  assert.equal(formatDuration(604800000), "1w");
  assert.equal(formatDuration(1), "1ms");
});

test("formatDuration rejects invalid numbers", () => {
  for (const value of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "5"]) {
    assert.throws(
      () => formatDuration(value as number),
      (err: unknown) =>
        err instanceof RangeError &&
        err.message === "ms must be a non-negative safe integer",
    );
  }
});

test("round trip", () => {
  const values = [0, 1, 999, 1000, 59999, 60000, 3599999, 86400000, 604799999,
    604800000, 90061001, Number.MAX_SAFE_INTEGER];
  for (let i = 0; i < 2000; i++) {
    values.push(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
  }
  for (const ms of values) {
    assert.equal(parseDuration(formatDuration(ms)), ms, String(ms));
  }
});
```

How a few of the rules are handled:
- **Units (rule 1):** the pattern tries `ms` before `m`, so `1m30ms` reads as 1 minute plus 30 ms. A leftover unit with no number in front of it, as in `1mss`, is rejected.
- **Digits (rule 3):** `\d` is used without the `u` flag, so it matches only ASCII digits. Non-ASCII digits like `١` are rejected.
- **Out of range (rule 8):** numbers too large to represent become `Infinity`, which gives `duration out of range`.
- **Round trip (rule 14):** `formatDuration` only produces whole counts, so the sums stay exact and parsing its output always gives back the same number.

I saved both files in the session's scratch folder: `scratch/duration.ts` and `scratch/duration.test.ts`.
