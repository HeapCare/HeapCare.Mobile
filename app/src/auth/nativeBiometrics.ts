export interface BiometricUnlockResult {
  unlocked: boolean;
  method: "native-biometric" | "fallback";
  reason?: string;
}

/**
 * Safely attempts native biometric unlock when `expo-local-authentication` is installed
 * in a device build, falling back cleanly on web or CI environments.
 */
export async function attemptBiometricUnlock(
  promptMessage = "Unlock HeapCare Workspace"
): Promise<BiometricUnlockResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const dynamicRequire = new Function("m", "return require(m)") as (m: string) => {
      hasHardwareAsync: () => Promise<boolean>;
      isEnrolledAsync: () => Promise<boolean>;
      authenticateAsync: (opts: { promptMessage: string }) => Promise<{ success: boolean }>;
    };
    const localAuth = dynamicRequire("expo-local-authentication");
    const hasHardware = await localAuth.hasHardwareAsync();
    const isEnrolled = hasHardware ? await localAuth.isEnrolledAsync() : false;
    if (!hasHardware || !isEnrolled) {
      return { unlocked: true, method: "fallback", reason: "No enrolled biometrics" };
    }
    const res = await localAuth.authenticateAsync({ promptMessage });
    return {
      unlocked: res.success,
      method: "native-biometric",
      reason: res.success ? undefined : "Authentication cancelled",
    };
  } catch {
    return { unlocked: true, method: "fallback", reason: "Biometric module unavailable" };
  }
}
