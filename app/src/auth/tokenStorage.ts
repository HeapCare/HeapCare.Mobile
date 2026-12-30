import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "heapcare_mobile_session_v1";

export interface StoredSession {
  accessToken: string;
  refreshToken?: string;
  expiresAtMs: number;
  subject: string;
  email: string;
  emailVerified: boolean;
  tenantId: string;
  hospitalId?: string;
  roles: string[];
  displayName: string;
}

let memoryFallback: string | null = null;

export async function saveStoredSession(session: StoredSession): Promise<void> {
  const serialized = JSON.stringify(session);
  if (Platform.OS === "web") {
    try {
      window.sessionStorage.setItem(SESSION_KEY, serialized);
    } catch {
      memoryFallback = serialized;
    }
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, serialized, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function loadStoredSession(): Promise<StoredSession | null> {
  let raw: string | null = null;
  if (Platform.OS === "web") {
    try {
      raw = window.sessionStorage.getItem(SESSION_KEY);
    } catch {
      raw = memoryFallback;
    }
  } else {
    raw = await SecureStore.getItemAsync(SESSION_KEY);
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.accessToken || !parsed.subject || Date.now() >= parsed.expiresAtMs) {
      await clearStoredSession();
      return null;
    }
    return parsed;
  } catch {
    await clearStoredSession();
    return null;
  }
}

export async function clearStoredSession(): Promise<void> {
  memoryFallback = null;
  if (Platform.OS === "web") {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
