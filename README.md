# HeapCare Mobile

Mobile & tablet workspace for the **HeapCare** Hospital Management System.

## Packages

- **`src/` + `tests/`** — `@heapcare/mobile-portal-sdk` (TypeScript portal client & session manager)
- **`app/`** — **Expo (React Native + TypeScript)** mobile & tablet app (supports Android, iOS, iPad/Android tablets, and Web preview)

## Quick Start (Expo App)

```bash
cd app
npm install
cp .env.example .env
npm run web      # Instant browser preview (phone/tablet responsive)
npm start        # Scan QR code in Expo Go on your phone or tablet
```

### Default Live Configuration (`app/.env.example`)

- `EXPO_PUBLIC_API_BASE_URL=https://api.heapcare.in`
- `EXPO_PUBLIC_OIDC_AUTHORITY=https://auth.heapcare.in/realms/compilecare`
- `EXPO_PUBLIC_OIDC_CLIENT_ID=compilecare-web`

### Key Capabilities (v1)

- **Single login, dual workspaces** — routes automatically to **Staff Clinical Ops** or **Patient Portal** based on role, with a built-in workspace switcher.
- **Phone & tablet responsive shell** — bottom tab bar on phones (`< 768px`) and persistent left navigation rail + patient detail split-view on tablets (`>= 768px`).
- **Secure token storage** — `expo-secure-store` (Keychain/Keystore) on iOS/Android with `sessionStorage` fallback on Web.
- **Preview mode** — explore both Staff & Patient workspaces with **synthetic data only** before configuring mobile redirect URIs in Keycloak.

## Root SDK Verification

```bash
npm run build
npm test
```
