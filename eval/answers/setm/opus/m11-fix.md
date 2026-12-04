I couldn't run anything here, so neither file has been executed or type-checked. Both use only syntax that Node 24 can strip on its own, so you can run them directly with `node --test ttl-lru-cache.test.ts`.

```ts
// ttl-lru-cache.ts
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

function checkTtl(ttl: unknown, name: string): number {
  if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
  return ttl;
}

export class TtlLruCache<V> {
  private maxEntries: number;
  private ttlMs: number;
  private now: () => number;
  // Map insertion order is the recency order: first = least recently used.
  private entries = new Map<string, Entry<V>>();
  private counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    if (!Number.isInteger(opts.maxEntries) || opts.maxEntries <= 0) {
      throw new RangeError("maxEntries must be a positive integer");
    }
    this.ttlMs = checkTtl(opts.ttlMs, "ttlMs");
    this.maxEntries = opts.maxEntries;
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    this.purgeExpired(this.now());
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    // Validate before touching any state so a bad TTL leaves the cache unchanged.
    const ttl = ttlMs === undefined ? this.ttlMs : checkTtl(ttlMs, "ttlMs");
    const now = this.now();

    // Overwriting (live or expired) removes the old slot first: a rewrite never
    // needs to evict, and it re-enters at the most-recently-used end.
    this.entries.delete(key);

    if (this.entries.size >= this.maxEntries) {
      // Expired entries do not hold slots; dropping them is not an eviction.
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
    const entry = this.liveEntry(key, this.now());
    if (entry === undefined) {
      this.counters.misses += 1;
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.counters.hits += 1;
    return entry.value;
  }

  peek(key: string): V | undefined {
    return this.liveEntry(key, this.now())?.value;
  }

  has(key: string): boolean {
    return this.liveEntry(key, this.now()) !== undefined;
  }

  delete(key: string): boolean {
    const entry = this.liveEntry(key, this.now());
    if (entry === undefined) return false;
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

  /** Returns the entry if it is live; silently discards it if expired. */
  private liveEntry(key: string, now: number): Entry<V> | undefined {
    const entry = this.entries.get(key);
    if (entry === undefined) return undefined;
    if (now >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  private purgeExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (now >= entry.expiresAt) this.entries.delete(key);
    }
  }
}
```

```ts
// ttl-lru-cache.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function makeCache<V = string>(maxEntries: number, ttlMs: number) {
  const clock = { t: 1_000 };
  const cache = new TtlLruCache<V>({ maxEntries, ttlMs, now: () => clock.t });
  return { cache, clock };
}

test("constructor rejects invalid maxEntries", () => {
  for (const maxEntries of [0, -1, 1.5, NaN, Infinity, -Infinity]) {
    assert.throws(() => new TtlLruCache({ maxEntries, ttlMs: 100, now: () => 0 }), RangeError, String(maxEntries));
  }
  assert.doesNotThrow(() => new TtlLruCache({ maxEntries: 1, ttlMs: 100, now: () => 0 }));
});

test("constructor rejects invalid default ttl", () => {
  for (const ttlMs of [0, -1, NaN, Infinity, -Infinity]) {
    assert.throws(() => new TtlLruCache({ maxEntries: 2, ttlMs, now: () => 0 }), RangeError, String(ttlMs));
  }
  assert.doesNotThrow(() => new TtlLruCache({ maxEntries: 2, ttlMs: 0.5, now: () => 0 }));
});

test("set rejects invalid ttl and leaves cache unchanged", () => {
  const { cache, clock } = makeCache(2, 100);
  cache.set("a", "A");
  cache.set("b", "B");
  const before = cache.stats();
  for (const ttl of [0, -5, NaN, Infinity, -Infinity]) {
    assert.throws(() => cache.set("a", "X", ttl), RangeError, String(ttl));
    assert.throws(() => cache.set("c", "C", ttl), RangeError, String(ttl));
  }
  assert.deepEqual(cache.keys(), ["a", "b"]);
  assert.equal(cache.peek("a"), "A");
  assert.equal(cache.has("c"), false);
  assert.deepEqual(cache.stats(), before);
  // Original TTL of "a" was not restarted.
  clock.t += 100;
  assert.equal(cache.has("a"), false);
});

test("explicit undefined ttl uses default; per-entry ttl overrides it", () => {
  const { cache, clock } = makeCache(5, 100);
  cache.set("d", "D", undefined);
  cache.set("long", "L", 500);
  cache.set("short", "S", 10);
  clock.t += 10;
  assert.equal(cache.has("short"), false);
  assert.equal(cache.has("d"), true);
  clock.t += 90;
  assert.equal(cache.has("d"), false);
  assert.equal(cache.has("long"), true);
  clock.t += 400;
  assert.equal(cache.has("long"), false);
});

test("never holds more than maxEntries; evicts LRU and counts it", () => {
  const { cache } = makeCache(3, 1_000);
  for (let i = 0; i < 10; i++) {
    cache.set(`k${i}`, `v${i}`);
    assert.ok(cache.size <= 3);
  }
  assert.equal(cache.size, 3);
  assert.deepEqual(cache.keys(), ["k7", "k8", "k9"]);
  assert.equal(cache.stats().evictions, 7);
});

test("maxEntries 1 holds exactly one entry", () => {
  const { cache } = makeCache(1, 1_000);
  cache.set("a", "A");
  cache.set("b", "B");
  assert.deepEqual(cache.keys(), ["b"]);
  assert.equal(cache.stats().evictions, 1);
});

test("rewriting a key makes it most recently used", () => {
  const { cache } = makeCache(3, 1_000);
  cache.set("a", "A");
  cache.set("b", "B");
  cache.set("c", "C");
  cache.set("a", "A2");
  assert.deepEqual(cache.keys(), ["b", "c", "a"]);
  cache.set("d", "D");
  assert.deepEqual(cache.keys(), ["c", "a", "d"]);
  assert.equal(cache.peek("a"), "A2");
});

test("rewriting a key in a full cache does not evict", () => {
  const { cache } = makeCache(2, 1_000);
  cache.set("a", "A");
  cache.set("b", "B");
  cache.set("a", "A2");
  cache.set("b", "B2");
  assert.deepEqual(cache.keys(), ["a", "b"]);
  assert.equal(cache.stats().evictions, 0);
});

test("rewriting a key restarts its TTL", () => {
  const { cache, clock } = makeCache(2, 100);
  cache.set("a", "A");
  clock.t += 90;
  cache.set("a", "A2");
  clock.t += 90;
  assert.equal(cache.get("a"), "A2");
  clock.t += 10;
  assert.equal(cache.get("a"), undefined);
});

test("entry expires at exactly t + ttl, across the whole API", () => {
  const { cache, clock } = makeCache(3, 100);
  cache.set("a", "A");
  cache.set("b", "B", 1_000);
  clock.t += 99;
  assert.equal(cache.peek("a"), "A");
  assert.equal(cache.has("a"), true);
  assert.equal(cache.size, 2);

  clock.t += 1; // exactly t + ttl
  assert.equal(cache.peek("a"), undefined);
  assert.equal(cache.has("a"), false);
  assert.equal(cache.size, 1);
  assert.deepEqual(cache.keys(), ["b"]);
  assert.equal(cache.delete("a"), false);
  assert.equal(cache.get("a"), undefined);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 1, evictions: 0 });
});

test("get on an entry at its expiry millisecond is a miss", () => {
  const { cache, clock } = makeCache(2, 50);
  cache.set("a", "A");
  clock.t += 50;
  assert.equal(cache.get("a"), undefined);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 1, evictions: 0 });
});

test("expired entries do not occupy slots and are not evictions", () => {
  const { cache, clock } = makeCache(2, 1_000);
  cache.set("a", "A");
  cache.set("b", "B", 50);
  cache.get("a"); // b is now LRU
  clock.t += 50; // b expires
  cache.set("c", "C");
  assert.deepEqual(cache.keys(), ["a", "c"]);
  assert.equal(cache.stats().evictions, 0);

  cache.set("d", "D"); // now a real eviction of LRU "a"
  assert.deepEqual(cache.keys(), ["c", "d"]);
  assert.equal(cache.stats().evictions, 1);
});

test("expired entry is never evicted in place of a live one", () => {
  const { cache, clock } = makeCache(2, 1_000);
  cache.set("old", "O"); // LRU, live
  cache.set("tmp", "T", 10); // MRU, expires soon
  clock.t += 10;
  cache.set("new", "N");
  assert.deepEqual(cache.keys(), ["old", "new"]);
  assert.equal(cache.stats().evictions, 0);
});

test("setting an expired key is a fresh insert", () => {
  const { cache, clock } = makeCache(1, 10);
  cache.set("a", "A");
  clock.t += 10;
  cache.set("a", "A2");
  assert.equal(cache.get("a"), "A2");
  assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });
});

test("get counts hits/misses and refreshes recency", () => {
  const { cache } = makeCache(2, 1_000);
  cache.set("a", "A");
  cache.set("b", "B");
  assert.equal(cache.get("a"), "A");
  assert.equal(cache.get("zzz"), undefined);
  assert.deepEqual(cache.keys(), ["b", "a"]);
  cache.set("c", "C");
  assert.deepEqual(cache.keys(), ["a", "c"]);
  assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 1 });
});

test("get does not extend TTL", () => {
  const { cache, clock } = makeCache(2, 100);
  cache.set("a", "A");
  clock.t += 60;
  assert.equal(cache.get("a"), "A");
  clock.t += 40;
  assert.equal(cache.get("a"), undefined);
});

test("peek and has do not change recency or counters", () => {
  const { cache } = makeCache(2, 1_000);
  cache.set("a", "A");
  cache.set("b", "B");
  assert.equal(cache.peek("a"), "A");
  assert.equal(cache.has("a"), true);
  assert.equal(cache.peek("x"), undefined);
  assert.equal(cache.has("x"), false);
  assert.deepEqual(cache.keys(), ["a", "b"]);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  cache.set("c", "C");
  assert.deepEqual(cache.keys(), ["b", "c"]);
});

test("delete returns true only for a live entry", () => {
  const { cache, clock } = makeCache(3, 100);
  cache.set("a", "A");
  cache.set("b", "B", 10);
  assert.equal(cache.delete("a"), true);
  assert.equal(cache.delete("a"), false);
  assert.equal(cache.delete("missing"), false);
  clock.t += 10;
  assert.equal(cache.delete("b"), false);
  assert.equal(cache.size, 0);
  assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
});

test("stats returns a copy", () => {
  const { cache } = makeCache(2, 100);
  const s = cache.stats();
  s.hits = 99;
  assert.equal(cache.stats().hits, 0);
});
```

**What was fixed:**
1. **Bad numbers:** `maxEntries` must now be a positive integer, and a TTL must be a positive finite number. This applies to the default `ttlMs` in the constructor and to the `ttlMs` passed to `set`. The checks run before the cache is changed or the clock is read, so a bad value throws `RangeError` and changes nothing. `set` used `ttlMs || default`, which quietly swapped `0`/`NaN` for the default. It now uses the default only when `ttlMs` is `undefined`, and checks any other value.
2. **One entry too many:** the cache evicted only when it held *more than* `maxEntries` (`>`), so it could fill to `maxEntries + 1`. It now evicts when it holds `maxEntries` or more (`>=`).
3. **Rewrites:** `set` now deletes the existing key before re-inserting it. The key moves to the most-recently-used end, its TTL restarts, and the cache shrinks by one first, so a rewrite never evicts another key.
4. **Expiry:** an entry is expired once `now >= expiresAt`. `get`, `peek`, `has` and `delete` all check this through one helper. `size` and `keys()` remove expired entries first. When an insert finds the cache full, it removes expired entries before evicting a live one. Removing expired entries never adds to `evictions`, and setting an expired key counts as a new insert.

**Trade-off:** `size`, `keys()`, and an insert into a full cache now scan every entry to remove expired ones (O(n)). That keeps the behavior exactly as specified. If that becomes slow, you could keep a separate structure ordered by expiry time.
