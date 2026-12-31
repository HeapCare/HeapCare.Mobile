import { describe, expect, it } from "vitest";
import { shouldRequireBiometricUnlock } from "../app/src/auth/biometricLock.js";

describe("biometricLock policy", () => {
  it("never locks when disabled", () => {
    expect(shouldRequireBiometricUnlock({ enabled: false, lockAfterIdleMs: 1000 }, 0, 10_000)).toBe(false);
  });

  it("locks only after idle timeout elapses", () => {
    const policy = { enabled: true, lockAfterIdleMs: 5_000 };
    expect(shouldRequireBiometricUnlock(policy, 1000, 4000)).toBe(false);
    expect(shouldRequireBiometricUnlock(policy, 1000, 6000)).toBe(true);
  });
});
