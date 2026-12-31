import { describe, expect, it } from "vitest";
import { OfflineQueueCache } from "../app/src/storage/offlineQueueCache.js";

describe("OfflineQueueCache", () => {
  it("stores and returns isolated copies per hospital", () => {
    const cache = new OfflineQueueCache<{ id: string; token: string }>(60_000);
    cache.save("h-1", [{ id: "q-1", token: "01" }], 1000);

    const snapshot = cache.get("h-1", 2000);
    expect(snapshot?.items).toEqual([{ id: "q-1", token: "01" }]);
    expect(cache.get("h-2", 2000)).toBeNull();
  });

  it("reports staleness and expires entries past maxAgeMs", () => {
    const cache = new OfflineQueueCache<{ id: string }>(10_000);
    cache.save("h-1", [{ id: "q-1" }], 1000);

    expect(cache.isStale("h-1", 2000, 2500)).toBe(false);
    expect(cache.isStale("h-1", 2000, 5000)).toBe(true);
    expect(cache.get("h-1", 12_000)).toBeNull();
  });
});
