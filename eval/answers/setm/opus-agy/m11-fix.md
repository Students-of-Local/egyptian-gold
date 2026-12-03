I've fixed all four defects. With Node v26.12.0, `node --test ttl-lru-cache.test.ts` passes all 27 tests. `tsc --noEmit --strict` (TypeScript 5.9.3) reports no errors on either file. I saved both files in the workspace as `ttl-lru-cache.ts` and `ttl-lru-cache.test.ts`. The test file imports `./ttl-lru-cache.ts`, so change that path if your module has a different name.

What changed:
1. **Bad numbers (defect 1):** The constructor checks that `maxEntries` is a positive integer and that `ttlMs` is a positive finite number. `set` checks `ttlMs` whenever it isn't `undefined`. These checks run before anything is changed, so a `RangeError` leaves the cache exactly as it was. `ttlMs || default` became `ttlMs ?? default`, so passing `0` now throws instead of quietly using the default.
2. **One entry too many (defect 2):** A new key now triggers eviction when the cache holds `size >= maxEntries`, not `>`. The map never grows past `maxEntries`.
3. **Rewrites (defect 3):** Rewriting an existing key deletes it and adds it back, so it becomes the most recently used and its TTL restarts. A rewrite never evicts another key.
4. **Expiry (defect 4):** An entry counts as expired when `now >= expiresAt`. Every public read checks this. `size`, `keys()` and a full-cache `set` first drop expired entries without counting them as evictions, so expired entries never take up a slot.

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

function assertMaxEntries(value: unknown): asserts value is number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new RangeError(`maxEntries must be a positive integer, got ${String(value)}`);
  }
}

function assertTtl(value: unknown, name: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number, got ${String(value)}`);
  }
}

export class TtlLruCache<V> {
  private maxEntries: number;
  private ttlMs: number;
  private now: () => number;
  // Map iteration order is insertion order: first key = least recently used.
  private entries = new Map<string, Entry<V>>();
  private counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    assertMaxEntries(opts.maxEntries);
    assertTtl(opts.ttlMs, "ttlMs");
    this.maxEntries = opts.maxEntries;
    this.ttlMs = opts.ttlMs;
    this.now = opts.now ?? (() => Date.now());
  }

  get size(): number {
    this.purgeExpired(this.now());
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    if (ttlMs !== undefined) assertTtl(ttlMs, "ttlMs");
    const ttl = ttlMs ?? this.ttlMs;
    const now = this.now();

    const existing = this.entries.get(key);
    if (existing !== undefined) {
      // Live rewrite or expired leftover: either way remove it so the new
      // entry is re-inserted at the most recently used end. No eviction.
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      // Expired entries do not occupy slots; drop them before deciding.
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
    const live = this.liveEntry(key, this.now()) !== undefined;
    if (live) this.entries.delete(key);
    return live;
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
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function makeClock(start = 1_000) {
  let t = start;
  return {
    now: () => t,
    advance(ms: number) {
      t += ms;
    },
  };
}

function makeCache(maxEntries = 3, ttlMs = 100) {
  const clock = makeClock();
  const cache = new TtlLruCache<string>({ maxEntries, ttlMs, now: clock.now });
  return { clock, cache };
}

describe("validation", () => {
  test("constructor rejects bad maxEntries", () => {
    for (const maxEntries of [0, -1, 1.5, NaN, Infinity, -Infinity]) {
      assert.throws(() => new TtlLruCache({ maxEntries, ttlMs: 10 }), RangeError, `maxEntries=${maxEntries}`);
    }
    assert.throws(() => new TtlLruCache({ maxEntries: "2" as unknown as number, ttlMs: 10 }), RangeError);
  });

  test("constructor rejects bad ttlMs", () => {
    for (const ttlMs of [0, -5, NaN, Infinity, -Infinity]) {
      assert.throws(() => new TtlLruCache({ maxEntries: 1, ttlMs }), RangeError, `ttlMs=${ttlMs}`);
    }
    assert.throws(() => new TtlLruCache({ maxEntries: 1, ttlMs: undefined as unknown as number }), RangeError);
  });

  test("constructor accepts valid values including fractional ttl", () => {
    assert.doesNotThrow(() => new TtlLruCache({ maxEntries: 1, ttlMs: 0.5 }));
  });

  test("set rejects bad ttlMs and leaves the cache unchanged", () => {
    const { clock, cache } = makeCache(2, 100);
    cache.set("a", "A");
    cache.set("b", "B");
    clock.advance(10);
    for (const ttl of [0, -1, NaN, Infinity, -Infinity, "5" as unknown as number, null as unknown as number]) {
      assert.throws(() => cache.set("a", "X", ttl), RangeError, `ttl=${String(ttl)}`);
      assert.throws(() => cache.set("c", "C", ttl), RangeError, `ttl=${String(ttl)}`);
    }
    assert.deepEqual(cache.keys(), ["a", "b"]);
    assert.equal(cache.peek("a"), "A");
    assert.equal(cache.has("c"), false);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    // "a" kept its original TTL (written at 1000, expires at 1100).
    clock.advance(89);
    assert.equal(cache.has("a"), true);
    clock.advance(1);
    assert.equal(cache.has("a"), false);
  });

  test("set with explicit undefined ttl uses the default", () => {
    const { clock, cache } = makeCache(2, 100);
    cache.set("a", "A", undefined);
    clock.advance(99);
    assert.equal(cache.has("a"), true);
    clock.advance(1);
    assert.equal(cache.has("a"), false);
  });
});

describe("capacity and eviction", () => {
  test("never holds more than maxEntries", () => {
    const { cache } = makeCache(3);
    for (let i = 0; i < 10; i++) {
      cache.set(`k${i}`, `v${i}`);
      assert.ok(cache.size <= 3);
    }
    assert.equal(cache.size, 3);
    assert.deepEqual(cache.keys(), ["k7", "k8", "k9"]);
    assert.equal(cache.stats().evictions, 7);
  });

  test("maxEntries 1 keeps only the latest key", () => {
    const { cache } = makeCache(1);
    cache.set("a", "A");
    cache.set("b", "B");
    assert.deepEqual(cache.keys(), ["b"]);
    assert.equal(cache.peek("a"), undefined);
    assert.equal(cache.stats().evictions, 1);
  });

  test("get refreshes recency so the LRU entry is evicted", () => {
    const { cache } = makeCache(2);
    cache.set("a", "A");
    cache.set("b", "B");
    assert.equal(cache.get("a"), "A");
    cache.set("c", "C");
    assert.deepEqual(cache.keys(), ["a", "c"]);
    assert.equal(cache.stats().evictions, 1);
  });

  test("peek and has do not change recency or counters", () => {
    const { cache } = makeCache(2);
    cache.set("a", "A");
    cache.set("b", "B");
    assert.equal(cache.peek("a"), "A");
    assert.equal(cache.has("a"), true);
    assert.equal(cache.peek("zz"), undefined);
    assert.equal(cache.has("zz"), false);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
    cache.set("c", "C");
    assert.deepEqual(cache.keys(), ["b", "c"]);
  });
});

describe("rewriting with set", () => {
  test("rewrite makes the key most recently used", () => {
    const { cache } = makeCache(3);
    cache.set("a", "A");
    cache.set("b", "B");
    cache.set("c", "C");
    cache.set("a", "A2");
    assert.deepEqual(cache.keys(), ["b", "c", "a"]);
    cache.set("d", "D");
    assert.deepEqual(cache.keys(), ["c", "a", "d"]);
    assert.equal(cache.peek("a"), "A2");
  });

  test("rewrite of a key in a full cache evicts nothing", () => {
    const { cache } = makeCache(2);
    cache.set("a", "A");
    cache.set("b", "B");
    cache.set("a", "A2");
    cache.set("b", "B2");
    cache.set("a", "A3");
    assert.equal(cache.size, 2);
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.equal(cache.stats().evictions, 0);
  });

  test("rewrite restarts the TTL with default or explicit ttl", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("a", "A");
    clock.advance(80);
    cache.set("a", "A2");
    clock.advance(80);
    assert.equal(cache.get("a"), "A2");
    cache.set("a", "A3", 10);
    clock.advance(9);
    assert.equal(cache.has("a"), true);
    clock.advance(1);
    assert.equal(cache.has("a"), false);
  });

  test("set does not touch counters", () => {
    const { cache } = makeCache(2);
    cache.set("a", "A");
    cache.set("a", "A2");
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });
});

describe("expiry", () => {
  test("entry is expired at exactly t + ttl", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("a", "A");
    clock.advance(99);
    assert.equal(cache.get("a"), "A");
    clock.advance(1);
    assert.equal(cache.get("a"), undefined);
    assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
  });

  test("get does not extend the TTL", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("a", "A");
    clock.advance(50);
    assert.equal(cache.get("a"), "A");
    clock.advance(50);
    assert.equal(cache.get("a"), undefined);
  });

  test("per-entry ttl overrides the default", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("short", "S", 10);
    cache.set("long", "L", 500);
    clock.advance(10);
    assert.equal(cache.has("short"), false);
    clock.advance(100);
    assert.equal(cache.has("long"), true);
    clock.advance(390);
    assert.equal(cache.has("long"), false);
  });

  test("expired entry is invisible to every read", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("a", "A");
    cache.set("b", "B", 1_000);
    clock.advance(100);
    assert.equal(cache.peek("a"), undefined);
    assert.equal(cache.has("a"), false);
    assert.equal(cache.size, 1);
    assert.deepEqual(cache.keys(), ["b"]);
    assert.equal(cache.delete("a"), false);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });

  test("size and keys skip expired entries before any other call", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("a", "A", 10);
    cache.set("b", "B");
    cache.set("c", "C", 20);
    clock.advance(20);
    assert.equal(cache.size, 1);
    const { clock: clock2, cache: cache2 } = makeCache(3, 100);
    cache2.set("a", "A", 10);
    cache2.set("b", "B");
    clock2.advance(10);
    assert.deepEqual(cache2.keys(), ["b"]);
  });

  test("expired entries do not occupy slots and are not evictions", () => {
    const { clock, cache } = makeCache(2, 100);
    cache.set("a", "A", 1_000);
    cache.set("b", "B", 10);
    clock.advance(10);
    cache.set("c", "C");
    assert.deepEqual(cache.keys(), ["a", "c"]);
    assert.equal(cache.peek("a"), "A");
    assert.equal(cache.stats().evictions, 0);
  });

  test("expired LRU entry in the middle frees a slot for a new key", () => {
    const { clock, cache } = makeCache(3, 100);
    cache.set("a", "A");
    cache.set("b", "B", 5);
    cache.set("c", "C");
    clock.advance(5);
    cache.set("d", "D");
    assert.deepEqual(cache.keys(), ["a", "c", "d"]);
    assert.equal(cache.stats().evictions, 0);
    cache.set("e", "E");
    assert.deepEqual(cache.keys(), ["c", "d", "e"]);
    assert.equal(cache.stats().evictions, 1);
  });

  test("setting an expired key re-inserts it as new and most recent", () => {
    const { clock, cache } = makeCache(2, 100);
    cache.set("a", "A", 10);
    cache.set("b", "B");
    clock.advance(10);
    cache.set("a", "A2");
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.equal(cache.get("a"), "A2");
    assert.deepEqual(cache.stats(), { hits: 1, misses: 0, evictions: 0 });
  });

  test("get on an expired key is a miss and stays a miss", () => {
    const { clock, cache } = makeCache(2, 100);
    cache.set("a", "A");
    clock.advance(200);
    assert.equal(cache.get("a"), undefined);
    assert.equal(cache.get("a"), undefined);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 2, evictions: 0 });
  });
});

describe("delete, get and stats", () => {
  test("delete returns true only for a live entry", () => {
    const { cache } = makeCache(2);
    cache.set("a", "A");
    assert.equal(cache.delete("a"), true);
    assert.equal(cache.delete("a"), false);
    assert.equal(cache.delete("missing"), false);
    assert.equal(cache.size, 0);
  });

  test("get counts hits and misses", () => {
    const { cache } = makeCache(2);
    cache.set("a", "A");
    assert.equal(cache.get("a"), "A");
    assert.equal(cache.get("a"), "A");
    assert.equal(cache.get("x"), undefined);
    assert.deepEqual(cache.stats(), { hits: 2, misses: 1, evictions: 0 });
  });

  test("stats returns a copy", () => {
    const { cache } = makeCache(2);
    const s = cache.stats();
    s.hits = 99;
    assert.deepEqual(cache.stats(), { hits: 0, misses: 0, evictions: 0 });
  });

  test("falsy values are stored and returned", () => {
    const clock = makeClock();
    const cache = new TtlLruCache<unknown>({ maxEntries: 3, ttlMs: 100, now: clock.now });
    cache.set("zero", 0);
    cache.set("empty", "");
    cache.set("undef", undefined);
    assert.equal(cache.get("zero"), 0);
    assert.equal(cache.get("empty"), "");
    assert.equal(cache.has("undef"), true);
    assert.equal(cache.size, 3);
  });

  test("defaults to Date.now when no clock is injected", () => {
    const cache = new TtlLruCache<string>({ maxEntries: 1, ttlMs: 60_000 });
    cache.set("a", "A");
    assert.equal(cache.get("a"), "A");
  });
});
```

Clearing out expired entries checks every entry, so it takes time proportional to the cache size. It only runs on `size`, on `keys()`, and when `set` adds a new key to a full cache.
