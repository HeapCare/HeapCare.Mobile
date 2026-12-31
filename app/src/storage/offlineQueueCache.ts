export interface CachedQueueSnapshot<T> {
  hospitalId: string;
  savedAtMs: number;
  items: T[];
}

export class OfflineQueueCache<T> {
  private readonly store = new Map<string, CachedQueueSnapshot<T>>();
  private readonly maxAgeMs: number;

  constructor(maxAgeMs = 15 * 60 * 1000) {
    this.maxAgeMs = maxAgeMs;
  }

  save(hospitalId: string, items: T[], nowMs = Date.now()): void {
    if (!hospitalId.trim()) return;
    this.store.set(hospitalId, {
      hospitalId,
      savedAtMs: nowMs,
      items: [...items],
    });
  }

  get(hospitalId: string, nowMs = Date.now()): CachedQueueSnapshot<T> | null {
    const snapshot = this.store.get(hospitalId);
    if (!snapshot) return null;
    if (nowMs - snapshot.savedAtMs > this.maxAgeMs) {
      this.store.delete(hospitalId);
      return null;
    }
    return {
      ...snapshot,
      items: [...snapshot.items],
    };
  }

  isStale(hospitalId: string, staleAfterMs = 2 * 60 * 1000, nowMs = Date.now()): boolean {
    const snapshot = this.store.get(hospitalId);
    if (!snapshot) return true;
    return nowMs - snapshot.savedAtMs > staleAfterMs;
  }

  clear(hospitalId?: string): void {
    if (hospitalId) this.store.delete(hospitalId);
    else this.store.clear();
  }
}
