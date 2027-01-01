import React, { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { listTenantContexts } from "./src/api/heapcareApi";
import {
  detectDefaultWorkspace,
  parseJwtClaims,
  type WorkspaceMode,
} from "./src/auth/jwt";
import {
  clearStoredSession,
  loadStoredSession,
  saveStoredSession,
  type StoredSession,
} from "./src/auth/tokenStorage";
import { ResponsiveShell, type NavTab } from "./src/components/ResponsiveShell";
import { SplashLoader } from "./src/components/SplashLoader";
import { BiometricLockOverlay } from "./src/components/BiometricLockOverlay";
import { defaultBiometricLockPolicy, shouldRequireBiometricUnlock } from "./src/auth/biometricLock";
import { attemptBiometricUnlock } from "./src/auth/nativeBiometrics";
import { appConfig } from "./src/config/env";
import { LoginScreen } from "./src/screens/LoginScreen";
import {
  PatientWorkspace,
  type PatientTabKey,
} from "./src/screens/PatientWorkspace";
import { StaffWorkspace, type StaffTabKey } from "./src/screens/StaffWorkspace";

WebBrowser.maybeCompleteAuthSession();

const STAFF_TABS: NavTab[] = [
  { key: "queue", label: "Today's Queue", shortLabel: "Queue" },
  { key: "appointments", label: "Appointments", shortLabel: "Visits" },
  { key: "patients", label: "Patient Lookup", shortLabel: "Patients" },
  { key: "billing", label: "Billing & Invoices", shortLabel: "Billing" },
];

const PATIENT_TABS: NavTab[] = [
  { key: "visits", label: "My Visits", shortLabel: "Visits" },
  { key: "link", label: "Portal Link", shortLabel: "Link" },
  { key: "preferences", label: "Preferences", shortLabel: "Privacy" },
];

export default function App() {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceMode>("staff");
  const [staffTab, setStaffTab] = useState<StaffTabKey>("queue");
  const [patientTab, setPatientTab] = useState<PatientTabKey>("visits");
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [pendingSignIn, setPendingSignIn] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const lastActiveRef = useRef(Date.now());

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background" || nextState === "inactive") {
        lastActiveRef.current = Date.now();
      } else if (nextState === "active" && session) {
        const shouldLock = shouldRequireBiometricUnlock(
          { ...defaultBiometricLockPolicy, enabled: true },
          lastActiveRef.current
        );
        if (shouldLock) setIsLocked(true);
      }
    });
    return () => sub.remove();
  }, [session]);

  const discovery = AuthSession.useAutoDiscovery(appConfig.oidcAuthority);
  const redirectUri =
    Platform.OS === "web" && typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback`
      : AuthSession.makeRedirectUri({
          scheme: "heapcare",
          path: "auth/callback",
        });

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: appConfig.oidcClientId,
      scopes: appConfig.oidcScope.split(/\s+/).filter(Boolean),
      redirectUri,
      usePKCE: true,
    },
    discovery
  );

  useEffect(() => {
    const minDelay = new Promise((resolve) => setTimeout(resolve, 900));
    void Promise.all([loadStoredSession(), minDelay]).then(([stored]) => {
      if (stored) {
        setSession(stored);
        setWorkspace(detectDefaultWorkspace(stored.roles));
      }
      setBooting(false);
    });
  }, []);

  useEffect(() => {
    if (!response) return;
    if (response.type !== "success" || !discovery) {
      if (response.type === "error") {
        setAuthError(response.error?.message ?? "Sign-in could not be completed.");
      }
      setLoading(false);
      return;
    }

    const code = response.params.code;
    if (!code || !request?.codeVerifier) {
      setAuthError("Missing PKCE authorization code.");
      setLoading(false);
      return;
    }

    void (async () => {
      try {
        const tokenRes = await AuthSession.exchangeCodeAsync(
          {
            clientId: appConfig.oidcClientId,
            code,
            redirectUri,
            extraParams: { code_verifier: request.codeVerifier! },
          },
          discovery
        );

        const claims = parseJwtClaims(tokenRes.accessToken);
        const realmRoles = claims.realm_access?.roles ?? [];
        const baseSession: StoredSession = {
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
          expiresAtMs:
            Date.now() + (tokenRes.expiresIn ?? 300) * 1000,
          subject: claims.sub ?? "",
          email: claims.email ?? claims.preferred_username ?? "user",
          emailVerified: Boolean(claims.email_verified),
          tenantId: "",
          roles: realmRoles,
          displayName: claims.name ?? claims.email ?? "HeapCare User",
        };

        try {
          const contexts = await listTenantContexts(baseSession);
          if (contexts.length > 0) {
            baseSession.tenantId = contexts[0].tenantId;
            baseSession.hospitalId = contexts[0].hospitalIds?.[0];
            baseSession.roles = Array.from(
              new Set([...realmRoles, ...(contexts[0].roles ?? [])])
            );
          }
        } catch {
          // Keep session valid so user can still enter patient portal or retry
        }

        await saveStoredSession(baseSession);
        setSession(baseSession);
        setIsDemoMode(false);
        setWorkspace(detectDefaultWorkspace(baseSession.roles));
        setAuthError(null);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Token exchange failed.");
      } finally {
        setLoading(false);
      }
    })();
  }, [discovery, redirectUri, request, response]);

  useEffect(() => {
    if (!pendingSignIn) {
      setWaitSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setWaitSeconds((prev) => {
        const next = prev + 1;
        if (next >= 65) {
          setPendingSignIn(false);
          setLoading(false);
          setAuthError(
            "auth.heapcare.in took too long to respond. Please check your connection and tap Sign in again."
          );
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [pendingSignIn]);

  useEffect(() => {
    if (!pendingSignIn || !request) return;
    setPendingSignIn(false);
    void promptAsync().catch((err) => {
      setAuthError(err instanceof Error ? err.message : "Could not launch sign-in.");
      setLoading(false);
    });
  }, [pendingSignIn, promptAsync, request]);

  const handleSignIn = async () => {
    setAuthError(null);
    setLoading(true);
    if (!request) {
      setPendingSignIn(true);
      return;
    }
    await promptAsync();
  };

  const handleStartPreview = (mode: WorkspaceMode) => {
    setAuthError(null);
    setIsDemoMode(true);
    setWorkspace(mode);
  };

  const handleSignOut = async () => {
    await clearStoredSession();
    setSession(null);
    setIsDemoMode(false);
    setAuthError(null);
  };

  if (booting) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <SplashLoader message="Preparing your hospital workspace..." />
      </SafeAreaProvider>
    );
  }

  if (loading && !session && !isDemoMode) {
    const loaderMessage =
      waitSeconds >= 10
        ? `Waking up auth.heapcare.in (${waitSeconds}s) — first sign-in can take up to a minute...`
        : "Connecting securely to auth.heapcare.in...";
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <SplashLoader
          message={loaderMessage}
          onCancel={() => {
            setPendingSignIn(false);
            setLoading(false);
          }}
        />
      </SafeAreaProvider>
    );
  }

  if (!session && !isDemoMode) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <LoginScreen
          loading={loading}
          error={authError}
          onSignIn={() => void handleSignIn()}
          onStartPreview={handleStartPreview}
        />
      </SafeAreaProvider>
    );
  }

  if (isLocked) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <BiometricLockOverlay
          userLabel={session?.email ?? "HeapCare"}
          onUnlock={() => {
            void attemptBiometricUnlock().then((res) => {
              if (res.unlocked) {
                lastActiveRef.current = Date.now();
                setIsLocked(false);
              }
            });
          }}
          onSignOut={() => {
            setIsLocked(false);
            void handleSignOut();
          }}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ResponsiveShell
        workspace={workspace}
        onSwitchWorkspace={setWorkspace}
        tabs={workspace === "staff" ? STAFF_TABS : PATIENT_TABS}
        activeTab={workspace === "staff" ? staffTab : patientTab}
        onSelectTab={(key) => {
          if (workspace === "staff") {
            setStaffTab(key as StaffTabKey);
          } else {
            setPatientTab(key as PatientTabKey);
          }
        }}
        userLabel={session?.email ?? "preview@heapcare.in"}
        isDemoMode={isDemoMode}
        onSignOut={() => void handleSignOut()}
      >
        {workspace === "staff" ? (
          <StaffWorkspace
            activeTab={staffTab}
            session={session}
            isDemoMode={isDemoMode}
          />
        ) : (
          <PatientWorkspace
            activeTab={patientTab}
            session={session}
            isDemoMode={isDemoMode}
          />
        )}
      </ResponsiveShell>
    </SafeAreaProvider>
  );
}
