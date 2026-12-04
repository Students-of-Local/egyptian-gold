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
  if (typeof ttlMs !== "number" || !Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError("ttlMs must be a positive finite number");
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
      throw new RangeError("maxEntries must be a positive integer");
    }
    assertTtl(opts.ttlMs);
    this.maxEntries = opts.maxEntries;
    this.ttlMs = opts.ttlMs;
    this.now = opts.now ?? Date.now;
  }

  /** Returns the entry only while it is live; an expired one is dropped on sight. */
  private live(key: string): Entry<V> | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  private dropExpired(): void {
    const t = this.now();
    for (const [key, entry] of this.entries) {
      if (t >= entry.expiresAt) this.entries.delete(key);
    }
  }

  get size(): number {
    this.dropExpired();
    return this.entries.size;
  }

  set(key: string, value: V, ttlMs?: number): void {
    const ttl = ttlMs === undefined ? this.ttlMs : ttlMs;
    assertTtl(ttl);
    this.dropExpired();
    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) {
        this.entries.delete(oldest);
        this.counters.evictions += 1;
      }
    }
    this.entries.set(key, { value, expiresAt: this.now() + ttl });
  }

  get(key: string): V | undefined {
    const entry = this.live(key);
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
    return this.live(key)?.value;
  }

  has(key: string): boolean {
    return this.live(key) !== undefined;
  }

  delete(key: string): boolean {
    const wasLive = this.live(key) !== undefined;
    this.entries.delete(key);
    return wasLive;
  }

  keys(): string[] {
    this.dropExpired();
    return [...this.entries.keys()];
  }

  stats(): CacheStats {
    return { ...this.counters };
  }
}
