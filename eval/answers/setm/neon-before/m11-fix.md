All four defects in `TtlLruCache` are fixed below: `constructor` and `set` now validate `maxEntries` (positive integer) and `ttlMs` (positive finite number) before mutating state, `set` promotes rewrites without evicting and evicts at `>= maxEntries` only after purging expired entries, and every API method treats entries as expired at `now >= expiresAt` without counting expiration as eviction.

```ts
export interface CacheOptions {
  maxEntries: number;
  ttlMs: number;
  now?: () => number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
}

interface Entry<V> {
  value: V;
  expiresAt: number;
}

function assertPositiveInteger(value: number, name: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer, received ${String(value)}`);
  }
  return value;
}

function assertPositiveFiniteNumber(value: number, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number, received ${String(value)}`);
  }
  return value;
}

export class TtlLruCache<V> {
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, Entry<V>>();
  private readonly counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    this.maxEntries = assertPositiveInteger(opts.maxEntries, "maxEntries");
    this.ttlMs = assertPositiveFiniteNumber(opts.ttlMs, "ttlMs");
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    if (this.entries.size > 0) {
      this.purgeExpired(this.now());
    }
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    const ttl =
      ttlMs === undefined
        ? this.ttlMs
        : assertPositiveFiniteNumber(ttlMs, "ttlMs");
    const now = this.now();

    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      this.purgeExpired(now);
      if (this.entries.size >= this.maxEntries) {
        const oldest = this.entries.keys().next().value;
        if (oldest !== undefined) {
          this.entries.delete(oldest);
          this.counters.evictions += 1;
        }
      }
    }

    this.entries.set(key, { value, expiresAt: now + ttl });
  }

  get(key: string): V | undefined {
    const entry = this.getLiveEntry(key);
    if (!entry) {
      this.counters.misses += 1;
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.counters.hits += 1;
    return entry.value;
  }

  peek(key: string): V | undefined {
    const entry = this.getLiveEntry(key);
    return entry ? entry.value : undefined;
  }

  has(key: string): boolean {
    return this.getLiveEntry(key) !== undefined;
  }

  delete(key: string): boolean {
    const entry = this.getLiveEntry(key);
    if (!entry) {
      return false;
    }
    return this.entries.delete(key);
  }

  keys(): string[] {
    if (this.entries.size > 0) {
      this.purgeExpired(this.now());
    }
    return [...this.entries.keys()];
  }

  stats(): CacheStats {
    return { ...this.counters };
  }

  private getLiveEntry(key: string): Entry<V> | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  private purgeExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (now >= entry.expiresAt) {
        this.entries.delete(key);
      }
    }
  }
}
```

```ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function createClock(start = 1000) {
  let time = start;
  return {
    now: () => time,
    advance(ms: number) {
      time += ms;
    },
    set(ms: number) {
      time = ms;
    },
  };
}

describe("TtlLruCache validation", () => {
  it("rejects non-positive or non-integer maxEntries in constructor", () => {
    const invalidMaxEntries = [
      0,
      -0,
      -1,
      -100,
      0.5,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      undefined as unknown as number,
      "2" as unknown as number,
    ];

    for (const maxEntries of invalidMaxEntries) {
      assert.throws(
        () => new TtlLruCache<number>({ maxEntries, ttlMs: 100 }),
        { name: "RangeError", message: /maxEntries must be a positive integer/ },
      );
    }
  });

  it("rejects non-positive or non-finite ttlMs in constructor", () => {
    const invalidTtls = [
      0,
      -0,
      -1,
      -0.001,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      undefined as unknown as number,
      null as unknown as number,
      "100" as unknown as number,
    ];

    for (const ttlMs of invalidTtls) {
      assert.throws(
        () => new TtlLruCache<number>({ maxEntries: 2, ttlMs }),
        { name: "RangeError", message: /ttlMs must be a positive finite number/ },
      );
    }
  });

  it("rejects invalid per-entry ttlMs in set and leaves cache unchanged", () => {
    const clock = createClock(1000);
    const cache = new TtlLruCache<string>({
      maxEntries: 2,
      ttlMs: 100,
      now: clock.now,
    });
    cache.set("a", "v1");
    cache.set("b", "v2");
    clock.advance(25);

    const invalidTtls = [
      0,
      -0,
      -5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      null as unknown as number,
    ];

    for (const ttlMs of invalidTtls) {
      assert.throws(
        () => cache.set("c", "v3", ttlMs),
        { name: "RangeError", message: /ttlMs must be a positive finite number/ },
      );
      assert.throws(
        () => cache.set("a", "updated", ttlMs),
        { name: "RangeError", message: /ttlMs must be a positive finite number/ },
      );
    }

    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["a", "b"]);
    assert.equal(cache.peek("a"), "v1");
    assert.equal(cache.peek("b"), "v2");
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

    // Original expiration at 1100 was not extended by the rejected writes at 1025
    clock.set(1099);
    assert.equal(cache.has("a"), true);
    clock.set(1100);
    assert.equal(cache.has("a"), false);
  });

  it("accepts fractional positive finite ttlMs and explicit undefined override", () => {
    const clock = createClock(100);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 0.5,
      now: clock.now,
    });
    cache.set("a", 1, undefined);
    clock.set(100.49);
    assert.equal(cache.get("a"), 1);
    clock.set(100.5);
    assert.equal(cache.get("a"), undefined);
  });
});

describe("TtlLruCache capacity and LRU eviction", () => {
  it("never exceeds maxEntries and evicts LRU on the (N + 1)-th distinct key", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 3,
      ttlMs: 1000,
      now: clock.now,
    });

    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);
    assert.equal(cache.size, 3);
    assert.deepEqual(cache.keys(), ["a", "b", "c"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

    cache.set("d", 4);
    assert.equal(cache.size, 3);
    assert.deepEqual(cache.keys(), ["b", "c", "d"]);
    assert.equal(cache.has("a"), false);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
  });

  it("handles maxEntries: 1 and empty string keys", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<string>({
      maxEntries: 1,
      ttlMs: 100,
      now: clock.now,
    });

    cache.set("", "empty");
    assert.equal(cache.size, 1);
    assert.equal(cache.get(""), "empty");

    cache.set("", "empty-2");
    assert.equal(cache.size, 1);
    assert.equal(cache.stats().evictions, 0);
    assert.equal(cache.peek(""), "empty-2");

    cache.set("next", "val");
    assert.equal(cache.size, 1);
    assert.deepEqual(cache.keys(), ["next"]);
    assert.equal(cache.has(""), false);
    assert.equal(cache.stats().evictions, 1);
  });

  it("promotes an overwritten key to MRU, restarts its TTL, and does not evict", () => {
    const clock = createClock(1000);
    const cache = new TtlLruCache<string>({
      maxEntries: 2,
      ttlMs: 100,
      now: clock.now,
    });

    cache.set("a", "v1");
    clock.advance(20);
    cache.set("b", "v2");
    assert.deepEqual(cache.keys(), ["a", "b"]);

    // Rewrite hot LRU key "a" at t=1050: becomes MRU, TTL restarts to 1150, no eviction
    clock.advance(30);
    cache.set("a", "v1-new");
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

    // Inserting "c" must evict "b" (now LRU), preserving "a"
    cache.set("c", "v3");
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["a", "c"]);
    assert.equal(cache.has("b"), false);
    assert.equal(cache.peek("a"), "v1-new");
    assert.equal(cache.stats().evictions, 1);

    // Original TTL of "a" was 1100; restarted TTL is 1150
    clock.set(1149);
    assert.equal(cache.peek("a"), "v1-new");
    clock.set(1150);
    assert.equal(cache.peek("a"), undefined);
  });

  it("restarts TTL with custom shorter or default duration on overwrite", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 100,
      now: clock.now,
    });

    cache.set("a", 1, 10);
    clock.set(5);
    cache.set("a", 2); // restarts with default 100 -> expires at 105
    clock.set(10);
    assert.equal(cache.peek("a"), 2);

    clock.set(20);
    cache.set("a", 3, 15); // restarts with custom 15 -> expires at 35
    clock.set(34);
    assert.equal(cache.peek("a"), 3);
    clock.set(35);
    assert.equal(cache.peek("a"), undefined);
  });
});

describe("TtlLruCache expiration semantics", () => {
  it("treats entries as expired at exact t + d across the whole API", () => {
    const clock = createClock(500);
    const cache = new TtlLruCache<string>({
      maxEntries: 4,
      ttlMs: 50,
      now: clock.now,
    });

    cache.set("g", "for-get");
    cache.set("p", "for-peek");
    cache.set("h", "for-has");
    cache.set("d", "for-delete");

    // 1ms before expiration: all live
    clock.set(549);
    assert.equal(cache.size, 4);
    assert.deepEqual(cache.keys(), ["g", "p", "h", "d"]);
    assert.equal(cache.peek("p"), "for-peek");
    assert.equal(cache.has("h"), true);
    assert.equal(cache.get("g"), "for-get");
    assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });

    // Exact expiration millisecond t + d = 550 (get did not extend TTL)
    clock.set(550);
    assert.equal(cache.get("g"), undefined);
    assert.equal(cache.peek("p"), undefined);
    assert.equal(cache.has("h"), false);
    assert.equal(cache.delete("d"), false);
    assert.equal(cache.size, 0);
    assert.deepEqual(cache.keys(), []);
    assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
  });

  it("hides expired entries from size and keys without altering live order", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 3,
      ttlMs: 100,
      now: clock.now,
    });

    cache.set("a", 1, 100);
    cache.set("b", 2, 20);
    cache.set("c", 3, 100);

    clock.set(20);
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["a", "c"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });

  it("does not count expired entries against maxEntries or evictions (LRU or MRU)", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 100,
      now: clock.now,
    });

    // MRU entry expires while LRU entry is still live
    cache.set("long", 1, 100);
    cache.set("short", 2, 10);

    clock.set(10);
    cache.set("newKey", 3, 100);
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["long", "newKey"]);
    assert.equal(cache.peek("long"), 1);
    assert.equal(cache.peek("newKey"), 3);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

    // LRU entry expires while MRU entry is still live
    clock.set(100); // "long" expires at 100, "newKey" expires at 110
    cache.set("third", 4, 100);
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["newKey", "third"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

    // Re-inserting an expired key name on a full cache does not evict
    clock.set(110); // "newKey" expires at 110, "third" expires at 200
    cache.set("newKey", 30, 50);
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["third", "newKey"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });
});

describe("TtlLruCache read/delete/stats contracts", () => {
  it("keeps peek and has side-effect free with respect to recency and counters", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 100,
      now: clock.now,
    });

    cache.set("a", 1);
    cache.set("b", 2);

    assert.equal(cache.peek("a"), 1);
    assert.equal(cache.has("a"), true);
    assert.equal(cache.peek("missing"), undefined);
    assert.equal(cache.has("missing"), false);
    assert.deepEqual(cache.keys(), ["a", "b"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

    // Inserting "c" still evicts "a", proving peek/has did not touch recency
    cache.set("c", 3);
    assert.deepEqual(cache.keys(), ["b", "c"]);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
  });

  it("updates recency and hit/miss counters on get", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 100,
      now: clock.now,
    });

    cache.set("a", 1);
    cache.set("b", 2);
    assert.equal(cache.get("a"), 1);
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.equal(cache.get("missing"), undefined);

    cache.set("c", 3);
    assert.deepEqual(cache.keys(), ["a", "c"]);
    assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 1 });
  });

  it("returns true from delete only when removing a live entry and does not increment evictions", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 50,
      now: clock.now,
    });

    cache.set("a", 1);
    assert.equal(cache.delete("a"), true);
    assert.equal(cache.delete("a"), false);
    assert.equal(cache.delete("never"), false);
    assert.equal(cache.size, 0);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });

  it("supports storing undefined values accurately", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number | undefined>({
      maxEntries: 2,
      ttlMs: 50,
      now: clock.now,
    });

    cache.set("u", undefined);
    assert.equal(cache.size, 1);
    assert.equal(cache.has("u"), true);
    assert.equal(cache.peek("u"), undefined);
    assert.equal(cache.get("u"), undefined);
    assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });
    assert.equal(cache.delete("u"), true);
    assert.equal(cache.has("u"), false);
  });

  it("returns defensive copies from keys() and stats()", () => {
    const clock = createClock(0);
    const cache = new TtlLruCache<number>({
      maxEntries: 2,
      ttlMs: 50,
      now: clock.now,
    });

    cache.set("a", 1);
    const k = cache.keys();
    k.push("mutated");
    assert.deepEqual(cache.keys(), ["a"]);

    const s = cache.stats();
    s.hits = 999;
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });
});
```

Verification:
- Ran `node --test` (Node `v26.12.0`) against scratch copies of [ttl-lru-cache.ts](ttl-lru-cache.ts) and [ttl-lru-cache.test.ts](ttl-lru-cache.test.ts): 16 passed, 0 failed across 4 suites.
- Verified direct ESM import of `ttl-lru-cache.ts` via `node --input-type=module`: exported `['TtlLruCache']` with no top-level side effects.
- `tsc` is not installed in this environment, so a standalone TypeScript compiler check could not be run; types were verified by inspection.
