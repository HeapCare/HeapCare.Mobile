export interface AppConfig {
  apiBaseUrl: string;
  oidcAuthority: string;
  oidcClientId: string;
  oidcScope: string;
}

const stripTrailingSlash = (url: string): string => url.replace(/\/+$/, "");

const env: Record<string, string | undefined> =
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env ?? {};

export const appConfig: AppConfig = {
  apiBaseUrl: stripTrailingSlash(
    env.EXPO_PUBLIC_API_BASE_URL || "https://api.heapcare.in"
  ),
  oidcAuthority: stripTrailingSlash(
    env.EXPO_PUBLIC_OIDC_AUTHORITY ||
      "https://auth.heapcare.in/realms/compilecare"
  ),
  oidcClientId: (env.EXPO_PUBLIC_OIDC_CLIENT_ID || "compilecare-web").trim(),
  oidcScope: (env.EXPO_PUBLIC_OIDC_SCOPE || "openid profile").trim(),
};
