import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import {
  ApiError,
  listPatientPortalAppointments,
  requestPatientPortalLink,
  updatePatientPortalPreferences,
  type PortalAppointmentItem,
  type PortalPreferences,
} from "../api/heapcareApi";
import type { StoredSession } from "../auth/tokenStorage";
import { previewPortalAppointments } from "../data/previewData";
import { colors } from "../theme/tokens";

export type PatientTabKey = "visits" | "link" | "preferences";

interface PatientWorkspaceProps {
  activeTab: PatientTabKey;
  session: StoredSession | null;
  isDemoMode: boolean;
}

const LOCALES: Array<{ value: PortalPreferences["preferredLocale"]; label: string }> = [
  { value: "en-IN", label: "English" },
  { value: "hi-IN", label: "हिन्दी" },
  { value: "mr-IN", label: "मराठी" },
];

export function PatientWorkspace({
  activeTab,
  session,
  isDemoMode,
}: PatientWorkspaceProps) {
  const [visits, setVisits] = useState<PortalAppointmentItem[]>(
    isDemoMode ? previewPortalAppointments : []
  );
  const [loading, setLoading] = useState(false);
  const [activationNotice, setActivationNotice] = useState<string | null>(null);
  const [linkRequested, setLinkRequested] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkMessage, setLinkMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefs, setPrefs] = useState<PortalPreferences>({
    appointmentReminders: true,
    labResultReadyAlerts: true,
    preferredLocale: "en-IN",
    dpdpConsentAccepted: false,
  });

  useEffect(() => {
    if (activeTab !== "visits") return;
    if (isDemoMode || !session || !session.hospitalId || !session.subject) {
      setVisits(previewPortalAppointments);
      setActivationNotice(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setActivationNotice(null);

    void listPatientPortalAppointments(session, session.hospitalId, session.subject)
      .then((items) => {
        if (!cancelled) setVisits(items);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.isActivationGated) {
          setActivationNotice(
            "Patient portal live access is currently activation-gated for this hospital (M23). Preview data is shown below."
          );
          setVisits(previewPortalAppointments);
        } else {
          setActivationNotice(
            err instanceof Error ? err.message : "Could not load upcoming visits."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, isDemoMode, session]);

  const handleRequestLink = async () => {
    setLinkMessage(null);
    if (isDemoMode || !session || !session.hospitalId) {
      setLinkRequested(true);
      setLinkMessage("Preview request recorded. In production, hospital staff review link requests before enabling access.");
      return;
    }

    setLinkBusy(true);
    try {
      await requestPatientPortalLink(session, session.hospitalId, {
        patientId: session.subject,
        channel: "App",
      });
      setLinkRequested(true);
      setLinkMessage("Link request submitted to the hospital registration desk.");
    } catch (err) {
      if (err instanceof ApiError && err.isActivationGated) {
        setLinkMessage("Patient portal linking is currently activation-gated for this hospital (HTTP 409).");
      } else {
        setLinkMessage(err instanceof Error ? err.message : "Could not submit link request.");
      }
    } finally {
      setLinkBusy(false);
    }
  };

  const handleSavePrefs = async () => {
    if (!prefs.dpdpConsentAccepted) {
      setSavedMessage(
        "Please accept DPDP privacy consent before saving notification preferences."
      );
      return;
    }

    if (isDemoMode || !session || !session.hospitalId) {
      setSavedMessage("Notification preferences saved (preview mode).");
      return;
    }

    setSavingPrefs(true);
    try {
      await updatePatientPortalPreferences(
        session,
        session.hospitalId,
        session.subject,
        prefs
      );
      setSavedMessage("Notification preferences saved.");
    } catch (err) {
      if (err instanceof ApiError && err.isActivationGated) {
        setSavedMessage(
          "Preferences cannot be saved yet because the patient portal gate is closed (HTTP 409)."
        );
      } else {
        setSavedMessage(
          err instanceof Error ? err.message : "Could not save preferences."
        );
      }
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {activeTab === "visits" && (
        <>
          <Text style={styles.pageTitle}>My Upcoming Visits</Text>
          <Text style={styles.pageSub}>
            {isDemoMode
              ? "Preview mode using synthetic appointment data"
              : "Synced securely from your linked hospital profile"}
          </Text>

          {activationNotice && (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{activationNotice}</Text>
            </View>
          )}

          {loading ? (
            <ActivityIndicator
              size="large"
              color={colors.tealDark}
              style={{ marginTop: 28 }}
            />
          ) : visits.length === 0 ? (
            <Text style={styles.emptyText}>No upcoming visits found.</Text>
          ) : (
            visits.map((visit) => (
              <View key={visit.appointmentId} style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{visit.departmentName}</Text>
                  <Text style={styles.cardMeta}>
                    {new Date(visit.startsAtUtc).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{visit.status}</Text>
                </View>
              </View>
            ))
          )}
        </>
      )}

      {activeTab === "link" && (
        <>
          <Text style={styles.pageTitle}>Hospital Portal Link</Text>
          <Text style={styles.pageSub}>
            Connect your verified identity to your hospital MRN to view visits and alerts.
          </Text>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>
              {linkRequested ? "Link Request Pending" : "Request Portal Access"}
            </Text>
            <Text style={styles.panelText}>
              {linkRequested
                ? "Your hospital registration desk will verify your identity before enabling live medical record access."
                : "HeapCare verifies your hospital identity separately before linking appointments, lab alerts, or prescription summaries."}
            </Text>
            {linkMessage && <Text style={styles.statusMsg}>{linkMessage}</Text>}
            <Pressable
              style={[styles.primaryBtn, (linkRequested || linkBusy) && styles.btnMuted]}
              disabled={linkRequested || linkBusy}
              onPress={() => void handleRequestLink()}
            >
              <Text style={styles.primaryBtnText}>
                {linkBusy
                  ? "Submitting..."
                  : linkRequested
                  ? "Request Submitted"
                  : "Request Hospital Link"}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {activeTab === "preferences" && (
        <>
          <Text style={styles.pageTitle}>Notifications &amp; Privacy</Text>
          <Text style={styles.pageSub}>
            Aligned with India DPDP Act consent requirements.
          </Text>

          <View style={styles.panel}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLabel}>Appointment reminders</Text>
                <Text style={styles.toggleHint}>Receive upcoming visit notifications.</Text>
              </View>
              <Switch
                value={prefs.appointmentReminders}
                onValueChange={(v) =>
                  setPrefs((p) => ({ ...p, appointmentReminders: v }))
                }
                trackColor={{ true: colors.tealDark }}
              />
            </View>

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLabel}>Lab result ready alerts</Text>
                <Text style={styles.toggleHint}>Get notified when reports are ready.</Text>
              </View>
              <Switch
                value={prefs.labResultReadyAlerts}
                onValueChange={(v) =>
                  setPrefs((p) => ({ ...p, labResultReadyAlerts: v }))
                }
                trackColor={{ true: colors.tealDark }}
              />
            </View>

            <Text style={[styles.toggleLabel, { marginTop: 6 }]}>Preferred language</Text>
            <View style={styles.localeRow}>
              {LOCALES.map((loc) => {
                const selected = prefs.preferredLocale === loc.value;
                return (
                  <Pressable
                    key={loc.value}
                    onPress={() =>
                      setPrefs((p) => ({ ...p, preferredLocale: loc.value }))
                    }
                    style={[styles.localeBtn, selected && styles.localeBtnActive]}
                  >
                    <Text
                      style={[
                        styles.localeText,
                        selected && styles.localeTextActive,
                      ]}
                    >
                      {loc.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.toggleRow, styles.consentRow]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLabel}>DPDP Privacy Consent *</Text>
                <Text style={styles.toggleHint}>
                  I consent to receiving HeapCare portal notifications for my care.
                </Text>
              </View>
              <Switch
                value={prefs.dpdpConsentAccepted}
                onValueChange={(v) => {
                  setSavedMessage(null);
                  setPrefs((p) => ({ ...p, dpdpConsentAccepted: v }));
                }}
                trackColor={{ true: colors.tealDark }}
              />
            </View>

            {savedMessage && (
              <Text
                style={[
                  styles.statusMsg,
                  !prefs.dpdpConsentAccepted && styles.statusError,
                ]}
              >
                {savedMessage}
              </Text>
            )}

            <Pressable
              style={[styles.primaryBtn, savingPrefs && styles.btnMuted]}
              disabled={savingPrefs}
              onPress={() => void handleSavePrefs()}
            >
              <Text style={styles.primaryBtnText}>
                {savingPrefs ? "Saving..." : "Save Preferences"}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12, paddingBottom: 36 },
  pageTitle: { fontSize: 22, fontWeight: "800", color: colors.text },
  pageSub: { fontSize: 13, color: colors.textMuted, marginBottom: 4 },
  noticeBox: {
    backgroundColor: colors.warningBg,
    borderRadius: 10,
    padding: 12,
  },
  noticeText: { color: colors.warningText, fontSize: 12.5, lineHeight: 18 },
  emptyText: { textAlign: "center", color: colors.textMuted, marginTop: 28, fontSize: 14 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  cardMeta: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  badge: {
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: { color: colors.tealDark, fontSize: 11, fontWeight: "700" },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 14,
  },
  panelTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  panelText: { fontSize: 13.5, color: colors.textMuted, lineHeight: 20 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  consentRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
  },
  toggleLabel: { fontSize: 14, fontWeight: "700", color: colors.text },
  toggleHint: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  localeRow: { flexDirection: "row", gap: 8 },
  localeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  localeBtnActive: {
    borderColor: colors.tealDark,
    backgroundColor: colors.tealSoft,
  },
  localeText: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
  localeTextActive: { color: colors.tealDark, fontWeight: "800" },
  statusMsg: { fontSize: 13, color: colors.successText, fontWeight: "600" },
  statusError: { color: colors.dangerText },
  primaryBtn: {
    backgroundColor: colors.teal,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },
  btnMuted: { backgroundColor: colors.border },
  primaryBtnText: { color: colors.navyDeep, fontSize: 14, fontWeight: "800" },
});
