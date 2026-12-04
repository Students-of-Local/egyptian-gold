Here is the pure TypeScript duration module exporting `DurationError`, `parseDuration`, and `formatDuration`, followed by its `node:test` test suite.

```ts
const MS_PER_MS = 1;
const MS_PER_S = 1_000;
const MS_PER_M = 60_000;
const MS_PER_H = 3_600_000;
const MS_PER_D = 86_400_000;
const MS_PER_W = 604_800_000;

interface Unit {
  readonly name: string;
  readonly ms: number;
}

const UNITS: readonly Unit[] = [
  { name: "w", ms: MS_PER_W },
  { name: "d", ms: MS_PER_D },
  { name: "h", ms: MS_PER_H },
  { name: "m", ms: MS_PER_M },
  { name: "s", ms: MS_PER_S },
  { name: "ms", ms: MS_PER_MS },
];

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
    while (i < len && input.charCodeAt(i) >= 0x30 && input.charCodeAt(i) <= 0x39) {
      i++;
    }
    if (i === numStart) {
      throw new DurationError(`invalid duration: "${input}"`);
    }

    if (i < len && input.charCodeAt(i) === 0x2e) {
      i++;
      const fracStart = i;
      while (i < len && input.charCodeAt(i) >= 0x30 && input.charCodeAt(i) <= 0x39) {
        i++;
      }
      if (i === fracStart) {
        throw new DurationError(`invalid duration: "${input}"`);
      }
    }

    const value = Number(input.slice(numStart, i));

    let unitIndex = -1;
    let unitMs = 0;
    if (i < len) {
      const code = input.charCodeAt(i);
      if (code === 0x77) {
        unitIndex = 0;
        unitMs = MS_PER_W;
        i += 1;
      } else if (code === 0x64) {
        unitIndex = 1;
        unitMs = MS_PER_D;
        i += 1;
      } else if (code === 0x68) {
        unitIndex = 2;
        unitMs = MS_PER_H;
        i += 1;
      } else if (code === 0x6d) {
        if (i + 1 < len && input.charCodeAt(i + 1) === 0x73) {
          unitIndex = 5;
          unitMs = MS_PER_MS;
          i += 2;
        } else {
          unitIndex = 3;
          unitMs = MS_PER_M;
          i += 1;
        }
      } else if (code === 0x73) {
        unitIndex = 4;
        unitMs = MS_PER_S;
        i += 1;
      }
    }

    if (unitIndex <= lastUnitIndex) {
      throw new DurationError(`invalid duration: "${input}"`);
    }

    lastUnitIndex = unitIndex;
    total += value * unitMs;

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
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DurationError, parseDuration, formatDuration } from "./duration.ts";

describe("DurationError", () => {
  it("is instanceof DurationError and Error with name DurationError", () => {
    const err = new DurationError("boom");
    assert.ok(err instanceof DurationError);
    assert.ok(err instanceof Error);
    assert.equal(err.name, "DurationError");
    assert.equal(err.message, "boom");
  });
});

describe("parseDuration", () => {
  it("parses all six units with exact millisecond sizes (Rule 1)", () => {
    assert.equal(parseDuration("1w"), 604_800_000);
    assert.equal(parseDuration("1d"), 86_400_000);
    assert.equal(parseDuration("1h"), 3_600_000);
    assert.equal(parseDuration("1m"), 60_000);
    assert.equal(parseDuration("1s"), 1_000);
    assert.equal(parseDuration("1ms"), 1);
  });

  it("rejects uppercase or mixed-case unit names (Rule 1)", () => {
    for (const bad of ["1W", "1D", "1H", "1M", "1S", "1MS", "1Ms", "1mS"]) {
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

  it("handles leading zeros, decimals, and rejects invalid number forms (Rules 2-3)", () => {
    assert.equal(parseDuration("90s"), 90_000);
    assert.equal(parseDuration("1.5h"), 5_400_000);
    assert.equal(parseDuration("007s"), 7_000);
    assert.equal(parseDuration("00.50s"), 500);
    assert.equal(parseDuration("0s"), 0);
    assert.ok(Object.is(parseDuration("0s"), 0));
    assert.equal(parseDuration("0.0ms"), 0);

    for (const bad of [
      "+1s",
      "-1s",
      "1e3s",
      "1E3s",
      "1,000s",
      "1_000s",
      ".5h",
      "1.h",
      "1.2.3s",
      "١s",
      "s",
      "123",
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

  it("allows only U+0020 spaces around and between terms (Rule 4)", () => {
    assert.equal(parseDuration("1h30m"), 5_400_000);
    assert.equal(parseDuration("1h 30m"), 5_400_000);
    assert.equal(parseDuration("   1h    30m   "), 5_400_000);
    assert.equal(
      parseDuration(" 1w2d 3h  4m5s 6ms "),
      604_800_000 + 2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5_000 + 6,
    );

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
      "\u00a01h",
      "1h,30m",
      "1h, 30m",
      "1h+30m",
      "1m s",
    ]) {
      assert.throws(
        () => parseDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.equal(err.name, "DurationError");
          assert.equal(err.message, `invalid duration: "${bad}"`);
          return true;
        },
      );
    }
  });

  it("enforces strictly descending unique units and distinguishes m vs ms (Rule 5)", () => {
    assert.equal(parseDuration("1m30ms"), 60_030);
    assert.equal(parseDuration("1m 30ms"), 60_030);
    assert.equal(parseDuration("0w0d0h0m0s0ms"), 0);

    for (const bad of [
      "30m1h",
      "1h1h",
      "1ms1s",
      "1ms1ms",
      "1m1m",
      "1s1m",
      "1d1w",
      "1mss",
      "1mm",
      "1min",
      "1h30m1h",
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

  it("sums all terms and rounds once at the end with Math.round (Rule 6)", () => {
    assert.equal(parseDuration("1.5h"), 5_400_000);
    assert.equal(parseDuration("0.5ms"), 1);
    assert.equal(parseDuration("1.4ms"), 1);
    assert.equal(parseDuration("0.4ms"), 0);
    assert.equal(parseDuration("0.0004s 0.4ms"), 1);
    assert.equal(parseDuration("0.0005s 0.5ms"), 1);
    assert.equal(parseDuration("0.0004s 0.1ms"), 1);
    assert.equal(parseDuration("0.0002s 0.2ms"), 0);
    assert.equal(parseDuration("0.0014s 0.4ms"), 2);
  });

  it("checks range after validating full string (Rules 7-8)", () => {
    assert.equal(parseDuration("9007199254740991ms"), Number.MAX_SAFE_INTEGER);
    assert.equal(parseDuration("9007199254740991.4ms"), Number.MAX_SAFE_INTEGER);

    for (const overflow of [
      "9007199254740992ms",
      "9007199254740991.5ms",
      "14892855w 6d 8h 59m 992ms",
      "1000000000000000w",
      `${"9".repeat(400)}w`,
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

    for (const invalidAfterHuge of [
      "999999999999999999w bad",
      "999999999999999999w 1w",
      `${"9".repeat(400)}w\n`,
    ]) {
      assert.throws(
        () => parseDuration(invalidAfterHuge),
        (err: unknown) => {
          assert.ok(err instanceof DurationError);
          assert.equal(err.message, `invalid duration: "${invalidAfterHuge}"`);
          return true;
        },
      );
    }
  });

  it("throws TypeError (not DurationError) for non-string inputs (Rule 9)", () => {
    for (const nonString of [
      null,
      undefined,
      0,
      1000,
      true,
      {},
      ["1s"],
      Symbol("1s"),
      new String("1s"),
    ]) {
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
  it("throws RangeError for invalid numbers (Rule 11)", () => {
    for (const bad of [
      -1,
      -100,
      0.5,
      1.1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
      "100" as unknown as number,
      null as unknown as number,
      undefined as unknown as number,
    ]) {
      assert.throws(
        () => formatDuration(bad),
        (err: unknown) => {
          assert.ok(err instanceof RangeError);
          assert.equal(err.message, "ms must be a non-negative safe integer");
          return true;
        },
      );
    }
  });

  it("formats zero and positive durations cleanly (Rules 12-13)", () => {
    assert.equal(formatDuration(0), "0ms");
    assert.equal(formatDuration(-0), "0ms");
    assert.equal(formatDuration(1), "1ms");
    assert.equal(formatDuration(999), "999ms");
    assert.equal(formatDuration(1_000), "1s");
    assert.equal(formatDuration(60_030), "1m30ms");
    assert.equal(formatDuration(5_400_000), "1h30m");
    assert.equal(formatDuration(90_061_001), "1d1h1m1s1ms");
    assert.equal(formatDuration(604_800_000), "1w");
    assert.equal(formatDuration(Number.MAX_SAFE_INTEGER), "14892855w6d8h59m991ms");
  });

  it("round-trips with parseDuration across boundary and varied values (Rule 14)", () => {
    const samples = [
      0,
      1,
      2,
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
      14_892_855 * 604_800_000 - 1,
      14_892_855 * 604_800_000,
      Number.MAX_SAFE_INTEGER - 1,
      Number.MAX_SAFE_INTEGER,
    ];
    for (const ms of samples) {
      assert.equal(parseDuration(formatDuration(ms)), ms, `round-trip failed for ${ms}`);
    }
  });
});
```

Checks run on Node v26.12.0 against scratch copies ([duration.ts](duration.ts) and [duration.test.ts](duration.test.ts)):
- `node --test .../scratch/duration.test.ts`: 12/12 tests passed across 3 suites.
- Direct ESM import check verified exact exports: `['DurationError', 'formatDuration', 'parseDuration']`.
- `tsc` is not installed in this environment, so static TypeScript checking was not run; the module uses only erasable TypeScript syntax compatible with Node 24 direct type stripping.
