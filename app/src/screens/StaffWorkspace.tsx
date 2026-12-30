import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  listAppointments,
  listInvoices,
  listPatients,
  listQueue,
  transitionQueueEntry,
  type AppointmentItemSummary,
  type InvoiceItemSummary,
  type PatientItemSummary,
  type QueueItemSummary,
  type QueueTransitionAction,
} from "../api/heapcareApi";
import type { StoredSession } from "../auth/tokenStorage";
import {
  previewAppointments,
  previewInvoices,
  previewPatients,
  previewQueue,
} from "../data/previewData";
import { colors, useResponsiveLayout } from "../theme/tokens";

export type StaffTabKey = "queue" | "appointments" | "patients" | "billing";

interface StaffWorkspaceProps {
  activeTab: StaffTabKey;
  session: StoredSession | null;
  isDemoMode: boolean;
}

function StatusPill({ label }: { label: string }) {
  const lower = label.toLowerCase();
  const tone =
    lower.includes("paid") || lower.includes("completed") || lower.includes("checkedin")
      ? { bg: colors.successBg, fg: colors.successText }
      : lower.includes("progress") || lower.includes("called") || lower.includes("partial")
      ? { bg: colors.warningBg, fg: colors.warningText }
      : { bg: colors.tealSoft, fg: colors.tealDark };

  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.pillText, { color: tone.fg }]}>{label}</Text>
    </View>
  );
}

export function StaffWorkspace({
  activeTab,
  session,
  isDemoMode,
}: StaffWorkspaceProps) {
  const { isTablet } = useResponsiveLayout();
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientItemSummary | null>(
    previewPatients[0]
  );

  const [queue, setQueue] = useState<QueueItemSummary[]>(isDemoMode ? previewQueue : []);
  const [appointments, setAppointments] = useState<AppointmentItemSummary[]>(
    isDemoMode ? previewAppointments : []
  );
  const [patients, setPatients] = useState<PatientItemSummary[]>(
    isDemoMode ? previewPatients : []
  );
  const [invoices, setInvoices] = useState<InvoiceItemSummary[]>(
    isDemoMode ? previewInvoices : []
  );

  useEffect(() => {
    if (isDemoMode || !session || !session.hospitalId) {
      setQueue(previewQueue);
      setAppointments(previewAppointments);
      setPatients(previewPatients);
      setInvoices(previewInvoices);
      setSelectedPatient(previewPatients[0]);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const hospitalId = session.hospitalId;
    const load = async () => {
      try {
        if (activeTab === "queue") {
          const items = await listQueue(session, hospitalId);
          if (!cancelled) setQueue(items);
        } else if (activeTab === "appointments") {
          const items = await listAppointments(session, hospitalId);
          if (!cancelled) setAppointments(items);
        } else if (activeTab === "patients") {
          const items = await listPatients(session, hospitalId, search);
          if (!cancelled) {
            setPatients(items);
            setSelectedPatient(items[0] ?? null);
          }
        } else if (activeTab === "billing") {
          const items = await listInvoices(session, hospitalId);
          if (!cancelled) setInvoices(items);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load hospital data.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeTab, isDemoMode, search, session]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.mrn.toLowerCase().includes(q)
    );
  }, [patients, search]);

  const nextStatusForAction: Record<QueueTransitionAction, string> = {
    call: "Called",
    recall: "Waiting",
    start: "InProgress",
    complete: "Completed",
  };

  const handleQueueAction = async (
    item: QueueItemSummary,
    action: QueueTransitionAction
  ) => {
    setError(null);
    if (isDemoMode || !session || !session.hospitalId) {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, status: nextStatusForAction[action] } : q
        )
      );
      return;
    }

    setBusyId(item.id);
    try {
      const updated = await transitionQueueEntry(
        session,
        session.hospitalId,
        item.id,
        action
      );
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, ...updated, status: updated.status || nextStatusForAction[action] }
            : q
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update queue status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const totalCollected = useMemo(
    () => invoices.reduce((sum, i) => sum + Math.max(0, i.totalAmount - i.balanceDue), 0),
    [invoices]
  );
  const totalBalance = useMemo(
    () => invoices.reduce((sum, i) => sum + i.balanceDue, 0),
    [invoices]
  );

  const heading =
    activeTab === "queue"
      ? "Today's OPD Queue"
      : activeTab === "appointments"
      ? "Appointments"
      : activeTab === "patients"
      ? "Patient Lookup"
      : "Billing & Invoices";

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>{heading}</Text>
        <Text style={styles.pageSub}>
          {isDemoMode
            ? "Preview mode using synthetic hospital records"
            : session?.hospitalId
            ? `Hospital ID: ${session.hospitalId}`
            : "Select a hospital context from your tenant membership"}
        </Text>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.tealDark} />
        </View>
      )}

      {!loading && activeTab === "queue" && (
        <FlatList
          data={queue}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>IN QUEUE</Text>
                <Text style={styles.kpiValue}>{queue.length}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>ACTIVE</Text>
                <Text style={styles.kpiValue}>
                  {queue.filter((q) => q.status !== "Waiting").length}
                </Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>WAITING</Text>
                <Text style={styles.kpiValue}>
                  {queue.filter((q) => q.status === "Waiting").length}
                </Text>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const isBusy = busyId === item.id;
            const status = item.status.toLowerCase();
            return (
              <View style={styles.queueCard}>
                <View style={styles.cardRow}>
                  <View style={styles.tokenCircle}>
                    <Text style={styles.tokenText}>#{item.tokenNumber}</Text>
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle}>{item.patientName}</Text>
                    <Text style={styles.cardMeta}>
                      {item.departmentName}
                      {item.checkedInAt ? ` · ${item.checkedInAt}` : ""}
                    </Text>
                  </View>
                  <StatusPill label={item.status} />
                </View>

                {(status === "waiting" || status === "called" || status === "inprogress") && (
                  <View style={styles.actionRow}>
                    {status === "waiting" && (
                      <Pressable
                        disabled={isBusy}
                        style={[styles.actionBtn, styles.actionPrimary]}
                        onPress={() => void handleQueueAction(item, "call")}
                      >
                        <Text style={styles.actionPrimaryText}>
                          {isBusy ? "Calling..." : "Call Next"}
                        </Text>
                      </Pressable>
                    )}
                    {status === "called" && (
                      <>
                        <Pressable
                          disabled={isBusy}
                          style={[styles.actionBtn, styles.actionPrimary]}
                          onPress={() => void handleQueueAction(item, "start")}
                        >
                          <Text style={styles.actionPrimaryText}>
                            {isBusy ? "Starting..." : "Start Visit"}
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={isBusy}
                          style={[styles.actionBtn, styles.actionSecondary]}
                          onPress={() => void handleQueueAction(item, "recall")}
                        >
                          <Text style={styles.actionSecondaryText}>Return</Text>
                        </Pressable>
                      </>
                    )}
                    {status === "inprogress" && (
                      <Pressable
                        disabled={isBusy}
                        style={[styles.actionBtn, styles.actionPrimary]}
                        onPress={() => void handleQueueAction(item, "complete")}
                      >
                        <Text style={styles.actionPrimaryText}>
                          {isBusy ? "Saving..." : "Complete"}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No walk-in queue entries right now.</Text>
          }
        />
      )}

      {!loading && activeTab === "appointments" && (
        <FlatList
          data={appointments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{item.patientName}</Text>
                <Text style={styles.cardMeta}>
                  {item.doctorName} · {item.departmentName}
                </Text>
                <Text style={styles.cardTime}>
                  {new Date(item.startsAtUtc).toLocaleString()}
                </Text>
              </View>
              <StatusPill label={item.status} />
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No scheduled appointments found.</Text>
          }
        />
      )}

      {!loading && activeTab === "patients" && (
        <View style={[styles.patientsContainer, isTablet && styles.patientsSplit]}>
          <View style={styles.patientsListCol}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search by patient name or MRN..."
              placeholderTextColor={colors.textSoft}
              value={search}
              onChangeText={setSearch}
            />
            <FlatList
              data={filteredPatients}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContentCompact}
              renderItem={({ item }) => {
                const selected = isTablet && selectedPatient?.id === item.id;
                return (
                  <Pressable
                    onPress={() => setSelectedPatient(item)}
                    style={[styles.card, selected && styles.cardSelected]}
                  >
                    <View style={styles.cardBody}>
                      <Text style={styles.cardTitle}>{item.fullName}</Text>
                      <Text style={styles.cardMeta}>MRN: {item.mrn}</Text>
                    </View>
                    {item.gender ? <StatusPill label={item.gender} /> : null}
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <Text style={styles.emptyText}>No matching patients found.</Text>
              }
            />
          </View>

          {isTablet && selectedPatient && (
            <View style={styles.detailPane}>
              <Text style={styles.detailKicker}>PATIENT SUMMARY</Text>
              <Text style={styles.detailName}>{selectedPatient.fullName}</Text>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>MRN</Text>
                <Text style={styles.detailValue}>{selectedPatient.mrn}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Gender</Text>
                <Text style={styles.detailValue}>{selectedPatient.gender || "—"}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Date of Birth</Text>
                <Text style={styles.detailValue}>
                  {selectedPatient.dateOfBirth || "—"}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Phone</Text>
                <Text style={styles.detailValue}>
                  {selectedPatient.phoneNumber || "—"}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {!loading && activeTab === "billing" && (
        <FlatList
          data={invoices}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>COLLECTED</Text>
                <Text style={styles.kpiValue}>₹{totalCollected.toFixed(0)}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>BALANCE DUE</Text>
                <Text style={styles.kpiValue}>₹{totalBalance.toFixed(0)}</Text>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{item.invoiceNumber}</Text>
                <Text style={styles.cardMeta}>
                  {item.patientName} · Total ₹{item.totalAmount.toFixed(2)}
                </Text>
                <Text style={styles.cardTime}>
                  Balance due: ₹{item.balanceDue.toFixed(2)}
                </Text>
              </View>
              <StatusPill label={item.status} />
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No invoices found.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 18, paddingTop: 18 },
  header: { marginBottom: 14 },
  pageTitle: { fontSize: 22, fontWeight: "800", color: colors.text },
  pageSub: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  errorBanner: {
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: colors.dangerText, fontSize: 13 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingBottom: 24, gap: 10 },
  listContentCompact: { paddingBottom: 24, gap: 10, paddingTop: 10 },
  kpiRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  kpiLabel: { fontSize: 10, fontWeight: "700", color: colors.textSoft, letterSpacing: 1 },
  kpiValue: { fontSize: 22, fontWeight: "800", color: colors.text, marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  queueCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  actionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  actionPrimary: { backgroundColor: colors.teal },
  actionPrimaryText: { color: colors.navyDeep, fontSize: 12.5, fontWeight: "800" },
  actionSecondary: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionSecondaryText: { color: colors.text, fontSize: 12.5, fontWeight: "700" },
  cardSelected: { borderColor: colors.tealDark, backgroundColor: colors.tealSoft },
  tokenCircle: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenText: { color: colors.teal, fontWeight: "800", fontSize: 15 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  cardMeta: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  cardTime: { fontSize: 11.5, color: colors.textSoft, marginTop: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: "700" },
  emptyText: { textAlign: "center", color: colors.textMuted, marginTop: 32, fontSize: 14 },

  patientsContainer: { flex: 1 },
  patientsSplit: { flexDirection: "row", gap: 16 },
  patientsListCol: { flex: 1 },
  searchInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: colors.text,
  },
  detailPane: {
    width: 320,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignSelf: "flex-start",
    gap: 12,
  },
  detailKicker: { fontSize: 10, fontWeight: "800", color: colors.tealDark, letterSpacing: 1.2 },
  detailName: { fontSize: 20, fontWeight: "800", color: colors.text },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  detailLabel: { fontSize: 13, color: colors.textMuted },
  detailValue: { fontSize: 13, fontWeight: "700", color: colors.text },
});
