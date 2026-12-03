All four defects in `TtlLruCache` are fixed below: constructor and `set` now validate `maxEntries` as a positive integer and every TTL as a positive finite number before mutating state, `set` removes an existing key before checking capacity and purges expired entries before evicting at `size >= maxEntries`, and every method treats entries as expired at `now >= expiresAt` without counting expiration as an eviction.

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

function assertPositiveInteger(value: number, name: string): void {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`);
  }
}

function assertPositiveFiniteNumber(value: number, name: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
}

export class TtlLruCache<V> {
  private maxEntries: number;
  private ttlMs: number;
  private now: () => number;
  private entries = new Map<string, Entry<V>>();
  private counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    assertPositiveInteger(opts.maxEntries, "maxEntries");
    assertPositiveFiniteNumber(opts.ttlMs, "ttlMs");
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
    assertPositiveFiniteNumber(ttl, "ttlMs");

    const now = this.now();
    this.entries.delete(key);

    if (this.entries.size >= this.maxEntries) {
      this.purgeExpired(now);
      if (this.entries.size >= this.maxEntries) {
        const oldest = this.entries.keys().next();
        if (!oldest.done) {
          this.entries.delete(oldest.value);
          this.counters.evictions += 1;
        }
      }
    }

    this.entries.set(key, { value, expiresAt: now + ttl });
  }

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      this.counters.misses += 1;
      return undefined;
    }
    if (this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      this.counters.misses += 1;
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.counters.hits += 1;
    return entry.value;
  }

  peek(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  has(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return false;
    }
    return true;
  }

  delete(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    this.entries.delete(key);
    return this.now() < entry.expiresAt;
  }

  keys(): string[] {
    this.purgeExpired(this.now());
    return [...this.entries.keys()];
  }

  stats(): CacheStats {
    return { ...this.counters };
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
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function createClock(initial = 1_000) {
  let time = initial;
  return {
    now: () => time,
    advance(ms: number) {
      time += ms;
    },
  };
}

describe("TtlLruCache", () => {
  describe("argument validation", () => {
    it("rejects non-positive or non-integer maxEntries in constructor", () => {
      const clock = createClock();
      for (const bad of [0, -0, -1, -50, 1.5, NaN, Infinity, -Infinity]) {
        assert.throws(
          () => new TtlLruCache({ maxEntries: bad, ttlMs: 100, now: clock.now }),
          RangeError,
          `expected RangeError for maxEntries=${String(bad)}`,
        );
      }
    });

    it("rejects non-positive or non-finite ttlMs in constructor", () => {
      const clock = createClock();
      for (const bad of [0, -0, -1, -0.5, NaN, Infinity, -Infinity]) {
        assert.throws(
          () => new TtlLruCache({ maxEntries: 2, ttlMs: bad, now: clock.now }),
          RangeError,
          `expected RangeError for ttlMs=${String(bad)}`,
        );
      }
    });

    it("accepts positive fractional ttlMs and maxEntries=1", () => {
      const clock = createClock(10);
      const cache = new TtlLruCache<string>({ maxEntries: 1, ttlMs: 0.5, now: clock.now });
      cache.set("a", "ok");
      assert.equal(cache.get("a"), "ok");
      clock.advance(0.5);
      assert.equal(cache.get("a"), undefined);
    });

    it("rejects bad per-entry ttlMs in set and leaves cache unchanged", () => {
      const clock = createClock(100);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 50, now: clock.now });
      cache.set("a", 1);
      cache.set("b", 2);

      for (const bad of [0, -0, -10, NaN, Infinity, -Infinity]) {
        assert.throws(
          () => cache.set("a", 99, bad),
          RangeError,
          `expected RangeError for overwrite ttlMs=${String(bad)}`,
        );
        assert.throws(
          () => cache.set("c", 3, bad),
          RangeError,
          `expected RangeError for insert ttlMs=${String(bad)}`,
        );
      }

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.equal(cache.peek("a"), 1);
      assert.equal(cache.peek("b"), 2);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      // Original TTL of "a" is unchanged (expires at 150)
      clock.advance(49);
      assert.equal(cache.peek("a"), 1);
      clock.advance(1);
      assert.equal(cache.peek("a"), undefined);
    });
  });

  describe("capacity and LRU eviction", () => {
    it("never exceeds maxEntries and evicts the least recently used entry", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      cache.set("c", 3);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "c"]);
      assert.equal(cache.has("a"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });

    it("works correctly with maxEntries = 1", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 1, ttlMs: 100, now: clock.now });

      cache.set("a", 1);
      assert.equal(cache.size, 1);
      cache.set("a", 2);
      assert.equal(cache.size, 1);
      assert.equal(cache.peek("a"), 2);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      cache.set("b", 3);
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), ["b"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });

    it("get promotes recency while peek and has do not", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);

      assert.equal(cache.peek("a"), 1);
      assert.equal(cache.has("a"), true);
      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      assert.equal(cache.get("a"), 1);
      assert.deepEqual(cache.keys(), ["b", "a"]);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });

      cache.set("c", 3);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.has("b"), false);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 1 });
    });
  });

  describe("rewriting existing keys", () => {
    it("promotes rewritten key to MRU without evicting another entry", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);

      // Rewrite the LRU key when cache is full
      cache.set("a", 10);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "a"]);
      assert.equal(cache.peek("a"), 10);
      assert.equal(cache.peek("b"), 2);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      // Next insert evicts "b", not "a"
      cache.set("c", 3);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.has("b"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });

    it("restarts TTL on rewrite using override or default TTL", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", 1);
      clock.advance(80);
      cache.set("a", 2); // restarts default TTL -> expires at 180

      clock.advance(50); // t = 130 (past original 100)
      assert.equal(cache.peek("a"), 2);

      cache.set("a", 3, 20); // override TTL -> expires at 150
      clock.advance(19); // t = 149
      assert.equal(cache.peek("a"), 3);
      clock.advance(1); // t = 150
      assert.equal(cache.peek("a"), undefined);
    });
  });

  describe("TTL expiration semantics", () => {
    it("treats an entry as live before t + d and expired at exact t + d across the whole API", () => {
      const clock = createClock(500);
      const cache = new TtlLruCache<string>({ maxEntries: 3, ttlMs: 100, now: clock.now });

      cache.set("a", "alpha");
      cache.set("b", "beta");
      cache.set("c", "gamma");

      clock.advance(99); // t = 599
      assert.equal(cache.size, 3);
      assert.deepEqual(cache.keys(), ["a", "b", "c"]);
      assert.equal(cache.has("a"), true);
      assert.equal(cache.peek("a"), "alpha");
      assert.equal(cache.get("a"), "alpha");
      // get does not extend TTL; "a" still expires at 600
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });

      clock.advance(1); // t = 600 (exact expiry)
      assert.equal(cache.peek("a"), undefined);
      assert.equal(cache.has("b"), false);
      assert.equal(cache.delete("c"), false);
      assert.equal(cache.size, 0);
      assert.deepEqual(cache.keys(), []);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });

      // get on expired entry counts as a miss, not an eviction
      cache.set("d", "delta", 50);
      clock.advance(50);
      assert.equal(cache.get("d"), undefined);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
    });

    it("does not let expired entries occupy slots or cause evictions on set", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("long", 1, 200);
      cache.set("short", 2, 50); // MRU, but shorter TTL

      clock.advance(50); // "short" is expired, "long" is still live
      cache.set("fresh", 3, 100);

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["long", "fresh"]);
      assert.equal(cache.peek("long"), 1);
      assert.equal(cache.peek("fresh"), 3);
      assert.equal(cache.has("short"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("handles size and keys when only some entries have expired", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 3, ttlMs: 100, now: clock.now });

      cache.set("a", 1, 30);
      cache.set("b", 2, 60);
      cache.set("c", 3, 90);

      clock.advance(30);
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "c"]);

      clock.advance(30);
      assert.deepEqual(cache.keys(), ["c"]);
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });
  });

  describe("delete, stats, and edge values", () => {
    it("delete returns true only when removing a live entry", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 50, now: clock.now });

      assert.equal(cache.delete("missing"), false);

      cache.set("live", 1);
      cache.set("expired", 2, 10);

      clock.advance(10);
      assert.equal(cache.delete("expired"), false);
      assert.equal(cache.delete("live"), true);
      assert.equal(cache.delete("live"), false);
      assert.equal(cache.size, 0);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("supports undefined values and empty string keys", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number | undefined>({ maxEntries: 1, ttlMs: 100, now: clock.now });

      cache.set("", undefined);
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), [""]);
      assert.equal(cache.has(""), true);
      assert.equal(cache.peek(""), undefined);
      assert.equal(cache.get(""), undefined);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });

      // Evicting the empty string key works
      cache.set("next", 42);
      assert.deepEqual(cache.keys(), ["next"]);
      assert.equal(cache.has(""), false);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 1 });
    });

    it("returns defensive copies from stats() and keys()", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });
      cache.set("a", 1);

      const s = cache.stats();
      s.hits = 999;
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      const k = cache.keys();
      k.push("injected");
      assert.deepEqual(cache.keys(), ["a"]);
    });
  });
});
```

Checks run: ran the test suite directly with `node --test` on Node v26.12.0 against [ttl-lru-cache.ts](ttl-lru-cache.ts) and [ttl-lru-cache.test.ts](ttl-lru-cache.test.ts) (15 passed, 0 failed); `tsc` is not installed in this environment so separate TypeScript typechecking was not run.
