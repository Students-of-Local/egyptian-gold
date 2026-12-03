Fixed all four defects in `TtlLruCache` and verified the module with 16 `node:test` unit tests (all passing).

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

function isPositiveFiniteNumber(value: number): boolean {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/**
 * In-memory LRU cache with per-entry TTL expiration and an injectable clock.
 */
export class TtlLruCache<V> {
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, Entry<V>>();
  private readonly counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    if (!Number.isInteger(opts.maxEntries) || opts.maxEntries <= 0) {
      throw new RangeError("maxEntries must be a positive integer");
    }
    if (!isPositiveFiniteNumber(opts.ttlMs)) {
      throw new RangeError("ttlMs must be a positive finite number");
    }
    this.maxEntries = opts.maxEntries;
    this.ttlMs = opts.ttlMs;
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    this.purgeExpired(this.now());
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    const ttl = ttlMs === undefined ? this.ttlMs : ttlMs;
    if (!isPositiveFiniteNumber(ttl)) {
      throw new RangeError("ttlMs must be a positive finite number");
    }

    const currentTime = this.now();
    this.purgeExpired(currentTime);

    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) {
        this.entries.delete(oldest);
        this.counters.evictions += 1;
      }
    }

    this.entries.set(key, { value, expiresAt: currentTime + ttl });
  }

  get(key: string): V | undefined {
    const entry = this.readLiveEntry(key);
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
    const entry = this.readLiveEntry(key);
    return entry ? entry.value : undefined;
  }

  has(key: string): boolean {
    return this.readLiveEntry(key) !== undefined;
  }

  delete(key: string): boolean {
    const entry = this.readLiveEntry(key);
    if (!entry) {
      return false;
    }
    this.entries.delete(key);
    return true;
  }

  keys(): string[] {
    this.purgeExpired(this.now());
    return [...this.entries.keys()];
  }

  stats(): CacheStats {
    return { ...this.counters };
  }

  private readLiveEntry(key: string): Entry<V> | undefined {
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

  private purgeExpired(currentTime: number): void {
    for (const [key, entry] of this.entries) {
      if (currentTime >= entry.expiresAt) {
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

function createClock(initial = 1000) {
  let time = initial;
  return {
    now: () => time,
    advance: (ms: number) => {
      time += ms;
    },
    set: (ms: number) => {
      time = ms;
    },
  };
}

describe("TtlLruCache", () => {
  describe("validation", () => {
    it("rejects non-positive or non-integer maxEntries with RangeError", () => {
      for (const badMax of [0, -0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        assert.throws(
          () => new TtlLruCache({ maxEntries: badMax, ttlMs: 100 }),
          RangeError,
        );
      }
    });

    it("rejects non-positive or non-finite constructor ttlMs with RangeError", () => {
      for (const badTtl of [0, -0, -10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        assert.throws(
          () => new TtlLruCache({ maxEntries: 2, ttlMs: badTtl }),
          RangeError,
        );
      }
    });

    it("rejects invalid per-entry ttlMs in set without mutating cache state", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });
      cache.set("a", 1);
      cache.set("b", 2);

      for (const badTtl of [0, -0, -5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        assert.throws(() => cache.set("a", 999, badTtl), RangeError);
        assert.throws(() => cache.set("c", 3, badTtl), RangeError);
      }

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.equal(cache.peek("a"), 1);
      assert.equal(cache.peek("b"), 2);
      assert.equal(cache.has("c"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("accepts positive fractional TTL values", () => {
      const clock = createClock(10);
      const cache = new TtlLruCache<string>({ maxEntries: 1, ttlMs: 0.5, now: clock.now });
      cache.set("k", "v");
      clock.advance(0.4);
      assert.equal(cache.get("k"), "v");
      clock.advance(0.1);
      assert.equal(cache.get("k"), undefined);
    });
  });

  describe("capacity and LRU eviction", () => {
    it("never exceeds maxEntries and evicts LRU entries", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "b"]);

      cache.set("c", 3);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "c"]);
      assert.equal(cache.has("a"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });

    it("supports maxEntries of 1", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 1, ttlMs: 1000, now: clock.now });

      cache.set("a", 1);
      assert.equal(cache.size, 1);
      cache.set("a", 2);
      assert.equal(cache.size, 1);
      assert.equal(cache.peek("a"), 2);
      assert.equal(cache.stats().evictions, 0);

      cache.set("b", 3);
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), ["b"]);
      assert.equal(cache.peek("b"), 3);
      assert.equal(cache.stats().evictions, 1);
    });

    it("updates recency on get so accessed keys survive eviction", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);
      assert.equal(cache.get("a"), 1);
      assert.deepEqual(cache.keys(), ["b", "a"]);

      cache.set("c", 3);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.has("b"), false);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 1 });
    });
  });

  describe("overwriting keys with set", () => {
    it("promotes rewritten key to MRU without evicting any entry", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);

      cache.set("a", 10);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "a"]);
      assert.equal(cache.stats().evictions, 0);

      cache.set("c", 3);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.peek("a"), 10);
      assert.equal(cache.has("b"), false);
      assert.equal(cache.stats().evictions, 1);
    });

    it("restarts TTL on overwrite using explicit ttlMs or cache default", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", "v1", 50);
      clock.set(40);
      cache.set("a", "v2", 80); // expires at 120

      clock.set(119);
      assert.equal(cache.peek("a"), "v2");

      cache.set("a", "v3"); // reverts to default ttlMs=100, expires at 219
      clock.set(150);
      assert.equal(cache.peek("a"), "v3");

      clock.set(218);
      assert.equal(cache.has("a"), true);

      clock.set(219);
      assert.equal(cache.has("a"), false);
    });
  });

  describe("TTL expiration semantics", () => {
    it("treats entry as expired at exact t + d and invisible across the entire API", () => {
      const clock = createClock(100);
      const cache = new TtlLruCache<string>({ maxEntries: 3, ttlMs: 50, now: clock.now });

      cache.set("a", "alpha");
      cache.set("b", "beta", 200);

      clock.set(149);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.equal(cache.has("a"), true);
      assert.equal(cache.peek("a"), "alpha");

      clock.set(150); // exact t + d for "a"
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), ["b"]);
      assert.equal(cache.has("a"), false);
      assert.equal(cache.peek("a"), undefined);
      assert.equal(cache.delete("a"), false);
      assert.equal(cache.get("a"), undefined);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 1, evictions: 0 });
    });

    it("does not count expired entries toward maxEntries or evictions", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("live", 1, 500);
      cache.set("short", 2, 50); // MRU, expires earlier than LRU "live"

      clock.set(50);
      cache.set("newKey", 3, 500);

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["live", "newKey"]);
      assert.equal(cache.peek("live"), 1);
      assert.equal(cache.peek("newKey"), 3);
      assert.equal(cache.has("short"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("allows reinserting an expired key at capacity without evicting live entries", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", 1, 50);
      cache.set("b", 2, 500);

      clock.set(50);
      cache.set("a", 10, 500);

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "a"]);
      assert.equal(cache.peek("a"), 10);
      assert.equal(cache.peek("b"), 2);
      assert.equal(cache.stats().evictions, 0);
    });
  });

  describe("peek, has, delete, values, and stats", () => {
    it("peek and has do not affect recency or counters", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);

      assert.equal(cache.peek("a"), 1);
      assert.equal(cache.has("a"), true);
      assert.equal(cache.peek("missing"), undefined);
      assert.equal(cache.has("missing"), false);

      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      cache.set("c", 3);
      assert.deepEqual(cache.keys(), ["b", "c"]);
      assert.equal(cache.has("a"), false);
    });

    it("delete returns true only for live entries and does not increment evictions", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 50, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2, 200);

      assert.equal(cache.delete("missing"), false);
      assert.equal(cache.delete("b"), true);
      assert.equal(cache.delete("b"), false);

      clock.set(50);
      assert.equal(cache.delete("a"), false);
      assert.equal(cache.size, 0);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("handles undefined and falsy values accurately", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<unknown>({ maxEntries: 4, ttlMs: 100, now: clock.now });

      cache.set("undef", undefined);
      cache.set("zero", 0);
      cache.set("empty", "");
      cache.set("false", false);

      assert.equal(cache.size, 4);
      assert.equal(cache.has("undef"), true);
      assert.equal(cache.peek("undef"), undefined);
      assert.equal(cache.get("undef"), undefined);
      assert.equal(cache.get("zero"), 0);
      assert.equal(cache.get("empty"), "");
      assert.equal(cache.get("false"), false);
      assert.deepEqual(cache.stats(), { hits: 4, misses: 0, evictions: 0 });
      assert.equal(cache.delete("undef"), true);
      assert.equal(cache.has("undef"), false);
    });

    it("returns a copy from stats() so external mutation cannot corrupt counters", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });
      cache.set("a", 1);
      cache.get("a");

      const s = cache.stats();
      s.hits = 999;
      s.misses = 999;
      s.evictions = 999;

      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });
    });
  });
});
```

Checks run: executed `node --test` on the TypeScript module and test file under Node `v26.12.0` (16/16 tests passed across 6 suites; no `tsc` binary was present in the environment for separate typechecking).
