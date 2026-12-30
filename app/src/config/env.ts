export interface AppConfig {
  apiBaseUrl: string;
  oidcAuthority: string;
  oidcClientId: string;
  oidcScope: string;
}

const stripTrailingSlash = (url: string): string => url.replace(/\/+$/, "");

export const appConfig: AppConfig = {
  apiBaseUrl: stripTrailingSlash(
    process.env.EXPO_PUBLIC_API_BASE_URL || "https://api.heapcare.in"
  ),
  oidcAuthority: stripTrailingSlash(
    process.env.EXPO_PUBLIC_OIDC_AUTHORITY ||
      "https://auth.heapcare.in/realms/compilecare"
  ),
  oidcClientId: (process.env.EXPO_PUBLIC_OIDC_CLIENT_ID || "compilecare-web").trim(),
  oidcScope: (process.env.EXPO_PUBLIC_OIDC_SCOPE || "openid profile").trim(),
};
