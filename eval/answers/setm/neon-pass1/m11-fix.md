Fixed all four defects in `TtlLruCache` while keeping all exported names and public signatures unchanged, and added a 20-test `node:test` suite using an injected clock.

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

function validateMaxEntries(maxEntries: number): number {
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    throw new RangeError(
      `maxEntries must be a positive integer, received ${String(maxEntries)}`,
    );
  }
  return maxEntries;
}

function validateTtlMs(ttlMs: number): number {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError(
      `ttlMs must be a positive finite number, received ${String(ttlMs)}`,
    );
  }
  return ttlMs;
}

export class TtlLruCache<V> {
  private maxEntries: number;
  private ttlMs: number;
  private now: () => number;
  private entries = new Map<string, Entry<V>>();
  private counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    this.maxEntries = validateMaxEntries(opts.maxEntries);
    this.ttlMs = validateTtlMs(opts.ttlMs);
    this.now = opts.now ?? Date.now;
  }

  private isExpired(entry: Entry<V>, now: number): boolean {
    return now >= entry.expiresAt;
  }

  private purgeExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (this.isExpired(entry, now)) {
        this.entries.delete(key);
      }
    }
  }

  get size(): number {
    this.purgeExpired(this.now());
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    const ttl = ttlMs === undefined ? this.ttlMs : validateTtlMs(ttlMs);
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
    const entry = this.entries.get(key);
    if (!entry) {
      this.counters.misses += 1;
      return undefined;
    }
    if (this.isExpired(entry, this.now())) {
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
    if (!entry) {
      return undefined;
    }
    if (this.isExpired(entry, this.now())) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  has(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) {
      return false;
    }
    if (this.isExpired(entry, this.now())) {
      this.entries.delete(key);
      return false;
    }
    return true;
  }

  delete(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) {
      return false;
    }
    this.entries.delete(key);
    return !this.isExpired(entry, this.now());
  }

  keys(): string[] {
    this.purgeExpired(this.now());
    return [...this.entries.keys()];
  }

  stats(): CacheStats {
    return { ...this.counters };
  }
}
```

```ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function createClock(initial = 1000) {
  let time = initial;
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

describe("TtlLruCache", () => {
  describe("input validation", () => {
    it("throws RangeError for invalid maxEntries in constructor", () => {
      const clock = createClock();
      for (const bad of [0, -0, -1, -100, 0.5, 1.5, NaN, Infinity, -Infinity]) {
        assert.throws(
          () => new TtlLruCache({ maxEntries: bad, ttlMs: 100, now: clock.now }),
          RangeError,
          `expected RangeError for maxEntries=${String(bad)}`,
        );
      }
    });

    it("throws RangeError for invalid ttlMs in constructor", () => {
      const clock = createClock();
      for (const bad of [0, -0, -1, -0.001, NaN, Infinity, -Infinity]) {
        assert.throws(
          () => new TtlLruCache({ maxEntries: 2, ttlMs: bad, now: clock.now }),
          RangeError,
          `expected RangeError for ttlMs=${String(bad)}`,
        );
      }
    });

    it("accepts positive integer maxEntries and positive finite fractional ttlMs", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<string>({ maxEntries: 1, ttlMs: 0.5, now: clock.now });
      cache.set("a", "v");
      assert.equal(cache.get("a"), "v");
      clock.advance(0.5);
      assert.equal(cache.get("a"), undefined);
    });

    it("throws RangeError for invalid per-entry ttlMs and leaves cache unchanged", () => {
      const clock = createClock(100);
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 50, now: clock.now });
      cache.set("a", "v1");
      cache.set("b", "v2");

      for (const bad of [0, -0, -10, NaN, Infinity, -Infinity]) {
        // Overwriting an existing key with a bad TTL must not change value, order, TTL, or stats.
        assert.throws(
          () => cache.set("a", "changed", bad),
          RangeError,
          `expected RangeError for overwrite ttlMs=${String(bad)}`,
        );
        // Inserting a new key on a full cache with a bad TTL must not evict anything.
        assert.throws(
          () => cache.set("c", "v3", bad),
          RangeError,
          `expected RangeError for insert ttlMs=${String(bad)}`,
        );
      }

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.equal(cache.peek("a"), "v1");
      assert.equal(cache.peek("b"), "v2");
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      // Original TTL for "a" was not extended or corrupted.
      clock.advance(49);
      assert.equal(cache.peek("a"), "v1");
      clock.advance(1);
      assert.equal(cache.peek("a"), undefined);
    });

    it("uses default ttlMs when ttlMs argument is explicitly undefined", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 25, now: clock.now });
      cache.set("a", 1, undefined);
      clock.advance(24);
      assert.equal(cache.has("a"), true);
      clock.advance(1);
      assert.equal(cache.has("a"), false);
    });
  });

  describe("capacity and LRU eviction", () => {
    it("never exceeds maxEntries and evicts LRU on (maxEntries + 1)th insert", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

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

    it("enforces maxEntries = 1", () => {
      const clock = createClock();
      const cache = new TtlLruCache<string>({ maxEntries: 1, ttlMs: 1000, now: clock.now });

      cache.set("a", "1");
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), ["a"]);

      cache.set("b", "2");
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), ["b"]);
      assert.equal(cache.has("a"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });

    it("evicts an empty-string key when it is least recently used", () => {
      const clock = createClock();
      const cache = new TtlLruCache<string>({ maxEntries: 1, ttlMs: 1000, now: clock.now });

      cache.set("", "empty");
      assert.equal(cache.get(""), "empty");
      cache.set("next", "val");
      assert.equal(cache.size, 1);
      assert.equal(cache.has(""), false);
      assert.deepEqual(cache.keys(), ["next"]);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 1 });
    });

    it("promotes accessed entry on get and updates hits/misses", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);
      assert.equal(cache.get("a"), 1);
      assert.equal(cache.get("missing"), undefined);
      assert.deepEqual(cache.keys(), ["b", "a"]);

      cache.set("c", 3);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.has("b"), false);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 1 });
    });

    it("peek and has do not alter recency or stats counters", () => {
      const clock = createClock();
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

      cache.set("a", 1);
      cache.set("b", 2);

      assert.equal(cache.peek("a"), 1);
      assert.equal(cache.peek("missing"), undefined);
      assert.equal(cache.has("a"), true);
      assert.equal(cache.has("missing"), false);

      assert.deepEqual(cache.keys(), ["a", "b"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      // "a" must still be the LRU entry evicted next.
      cache.set("c", 3);
      assert.deepEqual(cache.keys(), ["b", "c"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });
  });

  describe("rewriting existing keys with set", () => {
    it("promotes rewritten key to MRU without evicting another entry", () => {
      const clock = createClock();
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 1000, now: clock.now });

      cache.set("a", "v1");
      cache.set("b", "v2");

      // Rewrite the LRU key while the cache is full.
      cache.set("a", "v1-updated");

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["b", "a"]);
      assert.equal(cache.peek("a"), "v1-updated");
      assert.equal(cache.peek("b"), "v2");
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });

      // Inserting a new key must now evict "b", protecting rewritten "a".
      cache.set("c", "v3");
      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.has("b"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 1 });
    });

    it("restarts TTL on overwrite using explicit ttlMs or cache default", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", "v1", 500);
      clock.advance(50);

      // Overwriting without ttlMs resets to default (50 + 100 = 150), not old 500.
      cache.set("a", "v2");
      clock.set(149);
      assert.equal(cache.peek("a"), "v2");

      // Overwriting with explicit ttlMs resets to 149 + 30 = 179.
      cache.set("a", "v3", 30);
      clock.set(178);
      assert.equal(cache.peek("a"), "v3");
      clock.set(179);
      assert.equal(cache.peek("a"), undefined);
    });
  });

  describe("TTL expiration semantics", () => {
    it("treats entries as live at t + d - 1 and expired at exact t + d across the whole API", () => {
      const clock = createClock(1000);
      const cache = new TtlLruCache<string>({ maxEntries: 4, ttlMs: 50, now: clock.now });

      cache.set("k1", "v1");
      cache.set("k2", "v2");
      cache.set("k3", "v3");
      cache.set("k4", "v4");

      // One millisecond before expiry: all entries are live.
      clock.set(1049);
      assert.equal(cache.size, 4);
      assert.deepEqual(cache.keys(), ["k1", "k2", "k3", "k4"]);
      assert.equal(cache.has("k1"), true);
      assert.equal(cache.peek("k1"), "v1");

      // Exact expiration millisecond (t + d = 1050): invisible to every method.
      clock.set(1050);
      assert.equal(cache.peek("k1"), undefined);
      assert.equal(cache.has("k2"), false);
      assert.equal(cache.delete("k3"), false);
      assert.equal(cache.get("k4"), undefined);
      assert.equal(cache.size, 0);
      assert.deepEqual(cache.keys(), []);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 1, evictions: 0 });
    });

    it("does not extend TTL on get", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      cache.set("a", "v");
      clock.set(80);
      assert.equal(cache.get("a"), "v");
      clock.set(100);
      assert.equal(cache.get("a"), undefined);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
    });

    it("frees slots from expired entries without evicting live entries or counting evictions", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 100, now: clock.now });

      // MRU entry "b" expires before LRU entry "a".
      cache.set("a", "long", 100);
      cache.set("b", "short", 10);

      clock.set(10);
      // "b" is expired, so inserting "c" must discard "b" (not an eviction) and keep "a".
      cache.set("c", "new", 100);

      assert.equal(cache.size, 2);
      assert.deepEqual(cache.keys(), ["a", "c"]);
      assert.equal(cache.peek("a"), "long");
      assert.equal(cache.peek("b"), undefined);
      assert.equal(cache.peek("c"), "new");
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("hides expired entries from size and keys even when mixed with live entries", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 3, ttlMs: 100, now: clock.now });

      cache.set("a", 1, 10);
      cache.set("b", 2, 50);
      cache.set("c", 3, 20);

      clock.set(20);
      assert.equal(cache.size, 1);
      assert.deepEqual(cache.keys(), ["b"]);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });
  });

  describe("delete, undefined values, stats isolation, and default clock", () => {
    it("delete returns true only for a live entry and does not count as an eviction", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 2, ttlMs: 50, now: clock.now });

      assert.equal(cache.delete("missing"), false);

      cache.set("a", 1);
      assert.equal(cache.delete("a"), true);
      assert.equal(cache.delete("a"), false);
      assert.equal(cache.size, 0);

      cache.set("b", 2, 10);
      clock.set(10);
      assert.equal(cache.delete("b"), false);
      assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    });

    it("supports storing undefined as a live value", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<undefined | string>({ maxEntries: 2, ttlMs: 50, now: clock.now });

      cache.set("u", undefined);
      assert.equal(cache.size, 1);
      assert.equal(cache.has("u"), true);
      assert.equal(cache.peek("u"), undefined);
      assert.equal(cache.get("u"), undefined);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });

      clock.set(50);
      assert.equal(cache.has("u"), false);
      assert.equal(cache.get("u"), undefined);
      assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
    });

    it("returns a copy from stats() so external mutation cannot corrupt counters", () => {
      const clock = createClock(0);
      const cache = new TtlLruCache<number>({ maxEntries: 1, ttlMs: 100, now: clock.now });
      cache.set("a", 1);
      cache.get("a");

      const snapshot = cache.stats();
      snapshot.hits = 999;
      snapshot.misses = 999;
      snapshot.evictions = 999;

      assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });
    });

    it("works with the default Date.now clock when now is omitted", () => {
      const cache = new TtlLruCache<string>({ maxEntries: 2, ttlMs: 60_000 });
      cache.set("k", "v");
      assert.equal(cache.get("k"), "v");
      assert.equal(cache.size, 1);
    });
  });
});
```

Changes made:
- `validateMaxEntries` and `validateTtlMs` enforce positive integer `maxEntries` and positive finite `ttlMs` in `TtlLruCache.constructor` and `TtlLruCache.set` (using `ttlMs === undefined` rather than `||`) before mutating state.
- `TtlLruCache.set` deletes existing keys before re-inserting so overwrites move to MRU without evicting another key, purges expired entries when at `maxEntries`, and evicts the LRU live entry when `this.entries.size >= this.maxEntries`.
- `TtlLruCache.isExpired` uses `now >= entry.expiresAt`, and `get`, `peek`, `has`, `delete`, `size`, `keys`, and `set` all hide and discard expired entries without incrementing `evictions`.

Verification:
- `node --test` against the buggy starter code (Node v26.12.0): 18 failed, 2 passed.
- `node --test` against the fixed [ttl-lru-cache.ts](ttl-lru-cache.ts) and [ttl-lru-cache.test.ts](ttl-lru-cache.test.ts): 20 passed, 0 failed.
- Direct ESM import check (`node -e 'import(".../ttl-lru-cache.ts")...'`): printed `[ 'TtlLruCache' ]` with exit code 0.
- `tsc` is not installed in this environment, so static TypeScript typechecking could not be run.
