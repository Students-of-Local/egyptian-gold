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

function assertTtl(ttlMs: number): void {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError("ttlMs must be a positive finite number");
  }
}

export class TtlLruCache<V> {
  private maxEntries: number;
  private ttlMs: number;
  private now: () => number;
  // Map insertion order is the recency order: least recently used first.
  private entries = new Map<string, Entry<V>>();
  private counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    if (!Number.isInteger(opts.maxEntries) || opts.maxEntries <= 0) {
      throw new RangeError("maxEntries must be a positive integer");
    }
    assertTtl(opts.ttlMs);
    this.maxEntries = opts.maxEntries;
    this.ttlMs = opts.ttlMs;
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    this.purgeExpired(this.now());
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    // Validate before touching any state. Only an omitted TTL means "default".
    const ttl = ttlMs === undefined ? this.ttlMs : ttlMs;
    assertTtl(ttl);

    const now = this.now();
    // Per-entry TTLs mean an expired entry can sit anywhere in the order,
    // so all of them must go before deciding whether the cache is full.
    this.purgeExpired(now);

    // Deleting first makes a rewrite move to the most recently used position.
    const existed = this.entries.delete(key);
    if (!existed && this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      // Compare with undefined: "" is a valid key.
      if (oldest !== undefined) {
        this.entries.delete(oldest);
        this.counters.evictions += 1;
      }
    }
    this.entries.set(key, { value, expiresAt: now + ttl });
  }

  get(key: string): V | undefined {
    const entry = this.liveEntry(key);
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
    return this.liveEntry(key)?.value;
  }

  has(key: string): boolean {
    return this.liveEntry(key) !== undefined;
  }

  delete(key: string): boolean {
    return this.liveEntry(key) !== undefined && this.entries.delete(key);
  }

  keys(): string[] {
    this.purgeExpired(this.now());
    return [...this.entries.keys()];
  }

  stats(): CacheStats {
    return { ...this.counters };
  }

  /** Returns the entry if it is live, discarding it if it has expired. */
  private liveEntry(key: string): Entry<V> | undefined {
    const entry = this.entries.get(key);
    if (entry && this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  /** Discards every expired entry. This is not counted as eviction. */
  private purgeExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (now >= entry.expiresAt) this.entries.delete(key);
    }
  }
}
```

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function setup(maxEntries = 2, ttlMs = 100) {
  const clock = { t: 1000 };
  const cache = new TtlLruCache<number>({ maxEntries, ttlMs, now: () => clock.t });
  return { clock, cache };
}

const badTtls = [0, -1, NaN, Infinity, -Infinity];

test("constructor rejects bad maxEntries", () => {
  for (const maxEntries of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => new TtlLruCache({ maxEntries, ttlMs: 100 }), RangeError);
  }
});

test("constructor rejects bad ttlMs", () => {
  for (const ttlMs of badTtls) {
    assert.throws(() => new TtlLruCache({ maxEntries: 1, ttlMs }), RangeError);
  }
});

test("set rejects a bad TTL and leaves the cache unchanged", () => {
  const { clock, cache } = setup();
  cache.set("a", 1);
  cache.set("b", 2);
  for (const ttl of badTtls) {
    assert.throws(() => cache.set("a", 9, ttl), RangeError);
    assert.throws(() => cache.set("c", 9, ttl), RangeError);
  }
  assert.deepEqual(cache.keys(), ["a", "b"]);
  assert.equal(cache.peek("a"), 1);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  clock.t = 1100;
  assert.equal(cache.size, 0);
});

test("never holds more than maxEntries", () => {
  const { cache } = setup();
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("c", 3);
  assert.equal(cache.size, 2);
  assert.deepEqual(cache.keys(), ["b", "c"]);
  assert.equal(cache.stats().evictions, 1);
});

test("rewrite refreshes recency without evicting", () => {
  const { cache } = setup();
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("a", 10);
  assert.deepEqual(cache.keys(), ["b", "a"]);
  assert.equal(cache.stats().evictions, 0);
  cache.set("c", 3);
  assert.deepEqual(cache.keys(), ["a", "c"]);
  assert.equal(cache.peek("a"), 10);
});

test("rewrite restarts the TTL", () => {
  const { clock, cache } = setup();
  cache.set("a", 1);
  clock.t = 1090;
  cache.set("a", 2);
  clock.t = 1189;
  assert.equal(cache.get("a"), 2);
  clock.t = 1190;
  assert.equal(cache.get("a"), undefined);
});

test("get promotes and counts; peek and has do neither", () => {
  const { cache } = setup();
  cache.set("a", 1);
  cache.set("b", 2);
  assert.equal(cache.peek("a"), 1);
  assert.equal(cache.has("a"), true);
  assert.equal(cache.peek("x"), undefined);
  assert.equal(cache.has("x"), false);
  assert.deepEqual(cache.keys(), ["a", "b"]);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("x"), undefined);
  assert.deepEqual(cache.keys(), ["b", "a"]);
  assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
});

test("entry is live just before its deadline and gone exactly at it", () => {
  const { clock, cache } = setup();
  cache.set("a", 1);
  clock.t = 1099;
  assert.equal(cache.has("a"), true);
  clock.t = 1100;
  assert.equal(cache.get("a"), undefined);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 1, evictions: 0 });
});

// A fresh cache per method, so one call's cleanup cannot hide another's bug.
test("every read API treats an expired entry as absent", () => {
  const expired = () => {
    const { clock, cache } = setup();
    cache.set("a", 1);
    clock.t = 1100;
    return cache;
  };
  assert.equal(expired().get("a"), undefined);
  assert.equal(expired().peek("a"), undefined);
  assert.equal(expired().has("a"), false);
  assert.equal(expired().delete("a"), false);
  assert.equal(expired().size, 0);
  assert.deepEqual(expired().keys(), []);
});

test("expired entry takes no slot, even when it is most recently used", () => {
  const { clock, cache } = setup();
  cache.set("long", 1, 500);
  cache.set("short", 2, 10);
  clock.t = 1010;
  cache.set("new", 3);
  assert.deepEqual(cache.keys(), ["long", "new"]);
  assert.equal(cache.stats().evictions, 0);
});

test("delete returns true only for a live entry", () => {
  const { cache } = setup();
  cache.set("a", 1);
  assert.equal(cache.delete("a"), true);
  assert.equal(cache.delete("a"), false);
  assert.equal(cache.size, 0);
});

test("empty string is an ordinary key for eviction", () => {
  const { cache } = setup(1);
  cache.set("", 1);
  cache.set("a", 2);
  assert.deepEqual(cache.keys(), ["a"]);
  assert.equal(cache.stats().evictions, 1);
});
```

Save the first block as `ttl-lru-cache.ts` and the second as `ttl-lru-cache.test.ts`, then run `node --test ttl-lru-cache.test.ts`. I haven't run either one, so treat them as untested.

**What was wrong**
1. **Validation:** `maxEntries: 0` passed the `< 0` check, and TTLs weren't checked at all. `ttlMs || this.ttlMs` also silently replaced `0` or `NaN` with the default.
2. **Capacity:** `size > maxEntries` evicted one insert too late.
3. **Rewrites:** `Map.set` on an existing key keeps its old position, and the eviction check ran even when no new key was being added.
4. **Expiry:** `get` used `>` instead of `>=`. `peek`, `has`, `delete`, `size`, `keys` and eviction ignored expiry altogether.

**Performance trade-off:** `set`, `size` and `keys()` now scan every entry to remove expired ones, so they take O(n) time. This is needed for correctness because per-entry TTLs mean expiry order differs from recency order. If your caches are large and write-heavy, a min-heap ordered by expiry would avoid the full scan, at the cost of more bookkeeping.
