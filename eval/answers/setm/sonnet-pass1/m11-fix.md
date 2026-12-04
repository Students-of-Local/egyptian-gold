Both files are below. I couldn't run anything in this session (no code execution tool), so the tests, typecheck and Node 24 import are unverified.

`ttl-lru-cache.ts`:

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
    throw new RangeError(`ttlMs must be a positive finite number, got ${ttlMs}`);
  }
}

export class TtlLruCache<V> {
  private maxEntries: number;
  private ttlMs: number;
  private now: () => number;
  private entries = new Map<string, Entry<V>>();
  private counters: CacheStats = { hits: 0, misses: 0, evictions: 0 };

  constructor(opts: CacheOptions) {
    if (!Number.isInteger(opts.maxEntries) || opts.maxEntries <= 0) {
      throw new RangeError(`maxEntries must be a positive integer, got ${opts.maxEntries}`);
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
    const ttl = ttlMs === undefined ? this.ttlMs : ttlMs;
    assertTtl(ttl);
    const now = this.now();
    // Removing first makes a rewrite most recently used and frees its own slot.
    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) {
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

  private liveEntry(key: string): Entry<V> | undefined {
    const entry = this.entries.get(key);
    if (entry && this.now() >= entry.expiresAt) {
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

`ttl-lru-cache.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TtlLruCache } from "./ttl-lru-cache.ts";

function make(maxEntries = 2, ttlMs = 100) {
  const clock = { t: 1000 };
  const cache = new TtlLruCache<number>({ maxEntries, ttlMs, now: () => clock.t });
  return { cache, clock };
}

const badNumbers = [0, -1, NaN, Infinity, -Infinity];
const noStats = { hits: 0, misses: 0, evictions: 0 };

describe("validation", () => {
  it("rejects a bad maxEntries", () => {
    for (const maxEntries of [...badNumbers, 1.5]) {
      assert.throws(
        () => new TtlLruCache({ maxEntries, ttlMs: 100 }),
        { name: "RangeError", message: /maxEntries/ },
        `maxEntries ${maxEntries}`,
      );
    }
  });

  it("rejects a bad default TTL", () => {
    for (const ttlMs of badNumbers) {
      assert.throws(
        () => new TtlLruCache({ maxEntries: 1, ttlMs }),
        { name: "RangeError", message: /ttlMs/ },
        `ttlMs ${ttlMs}`,
      );
    }
  });

  it("rejects a bad per-entry TTL and leaves the cache unchanged", () => {
    const { cache, clock } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    for (const ttl of badNumbers) {
      for (const key of ["a", "new"]) {
        assert.throws(
          () => cache.set(key, 9, ttl),
          { name: "RangeError", message: /ttlMs/ },
          `${key} with ttl ${ttl}`,
        );
      }
    }
    assert.deepEqual(cache.keys(), ["a", "b"]);
    assert.equal(cache.peek("a"), 1);
    assert.deepEqual(cache.stats(), noStats);
    clock.t = 1100;
    assert.equal(cache.size, 0);
  });

  it("accepts the smallest capacity and a fractional TTL", () => {
    const { cache } = make(1, 0.5);
    cache.set("a", 1);
    assert.equal(cache.peek("a"), 1);
  });
});

describe("capacity and recency", () => {
  it("holds exactly maxEntries, then evicts the LRU entry", () => {
    const { cache } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    assert.equal(cache.size, 2);
    assert.equal(cache.stats().evictions, 0);
    cache.set("c", 3);
    assert.deepEqual(cache.keys(), ["b", "c"]);
    assert.equal(cache.stats().evictions, 1);
  });

  it("rewriting a key protects it and evicts nothing", () => {
    const { cache } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("a", 10);
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.equal(cache.stats().evictions, 0);
    cache.set("c", 3);
    assert.deepEqual(cache.keys(), ["a", "c"]);
    assert.equal(cache.peek("a"), 10);
  });

  it("get changes recency and counts hits and misses", () => {
    const { cache } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    assert.equal(cache.get("a"), 1);
    assert.equal(cache.get("missing"), undefined);
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.deepEqual(cache.stats(), { hits: 1, misses: 1, evictions: 0 });
  });

  it("peek and has change neither recency nor counters", () => {
    const { cache } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    assert.equal(cache.peek("a"), 1);
    assert.equal(cache.has("a"), true);
    assert.equal(cache.peek("missing"), undefined);
    assert.equal(cache.has("missing"), false);
    assert.deepEqual(cache.keys(), ["a", "b"]);
    assert.deepEqual(cache.stats(), noStats);
  });

  it("delete removes only the named live entry", () => {
    const { cache } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    assert.equal(cache.delete("a"), true);
    assert.equal(cache.delete("a"), false);
    assert.deepEqual(cache.keys(), ["b"]);
  });
});

describe("expiry", () => {
  // Each method gets a fresh cache so one call's cleanup cannot hide another's bug.
  function expired() {
    const made = make();
    made.cache.set("a", 1);
    made.clock.t = 1100;
    return made.cache;
  }

  it("is live one millisecond before the deadline", () => {
    const { cache, clock } = make();
    cache.set("a", 1);
    clock.t = 1099;
    assert.equal(cache.get("a"), 1);
    assert.equal(cache.has("a"), true);
    assert.equal(cache.size, 1);
  });

  it("get misses at the exact deadline", () => {
    const cache = expired();
    assert.equal(cache.get("a"), undefined);
    assert.deepEqual(cache.stats(), { hits: 0, misses: 1, evictions: 0 });
  });

  it("peek hides an expired entry", () => {
    assert.equal(expired().peek("a"), undefined);
  });

  it("has hides an expired entry", () => {
    assert.equal(expired().has("a"), false);
  });

  it("delete returns false for an expired entry", () => {
    assert.equal(expired().delete("a"), false);
  });

  it("size excludes an expired entry without counting an eviction", () => {
    const cache = expired();
    assert.equal(cache.size, 0);
    assert.deepEqual(cache.stats(), noStats);
  });

  it("keys excludes an expired entry", () => {
    assert.deepEqual(expired().keys(), []);
  });

  it("an expired entry takes no slot, even if it is not the LRU one", () => {
    const { cache, clock } = make();
    cache.set("long", 1, 500);
    cache.set("short", 2, 10);
    clock.t = 1010;
    cache.set("new", 3);
    assert.deepEqual(cache.keys(), ["long", "new"]);
    assert.equal(cache.stats().evictions, 0);
  });

  it("set restarts the TTL with the override or the default", () => {
    const { cache, clock } = make();
    cache.set("a", 1);
    cache.set("b", 2);
    clock.t = 1050;
    cache.set("a", 3);
    cache.set("b", 4, 200);
    clock.t = 1149;
    assert.equal(cache.has("a"), true);
    clock.t = 1150;
    assert.equal(cache.has("a"), false);
    clock.t = 1249;
    assert.equal(cache.has("b"), true);
    clock.t = 1250;
    assert.equal(cache.has("b"), false);
  });

  it("rewriting an expired key inserts it as most recently used", () => {
    const { cache, clock } = make();
    cache.set("a", 1, 10);
    cache.set("b", 2);
    clock.t = 1010;
    cache.set("a", 3);
    assert.deepEqual(cache.keys(), ["b", "a"]);
    assert.equal(cache.stats().evictions, 0);
  });
});
```

Run it with `node --test ttl-lru-cache.test.ts`.

**What changed in `TtlLruCache`:**
- **Validation:** the constructor and `set` now reject bad numbers before changing anything. An explicit `0` or `NaN` TTL no longer falls back silently to the default.
- **Capacity:** `set` makes room when the cache is already at `maxEntries`, not only after it has gone over.
- **Rewrites:** `set` removes the old key first, so a rewrite becomes most recently used and evicts nothing.
- **Expiry:** the deadline check is now `>=`, and every read, `delete`, `size`, `keys()` and capacity check ignores expired entries.

**Open risk:** because TTLs differ per entry, `size`, `keys()` and inserting a new key into a full cache scan every entry (O(n)). For a large, busy cache, an expiry-ordered heap would avoid the scan at the cost of more bookkeeping.
