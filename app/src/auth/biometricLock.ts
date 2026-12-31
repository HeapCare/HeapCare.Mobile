export interface BiometricLockPolicy {
  enabled: boolean;
  lockAfterIdleMs: number;
}

export const defaultBiometricLockPolicy: BiometricLockPolicy = {
  enabled: false,
  lockAfterIdleMs: 5 * 60 * 1000,
};

export function shouldRequireBiometricUnlock(
  policy: BiometricLockPolicy,
  lastActiveMs: number,
  nowMs = Date.now()
): boolean {
  if (!policy.enabled) return false;
  return nowMs - lastActiveMs >= policy.lockAfterIdleMs;
}
