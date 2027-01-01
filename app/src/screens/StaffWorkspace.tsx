import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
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
import { OfflineQueueCache } from "../storage/offlineQueueCache";

const queueCache = new OfflineQueueCache<QueueItemSummary>();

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
      ? { bg: colors.successBg, fg: colors.successText, dot: "#16a34a" }
      : lower.includes("progress") || lower.includes("called") || lower.includes("partial")
      ? { bg: colors.warningBg, fg: colors.warningText, dot: "#d97706" }
      : { bg: colors.tealSoft, fg: colors.tealDark, dot: colors.tealDark };

  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <View style={[styles.pillDot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.pillText, { color: tone.fg }]}>{label}</Text>
    </View>
  );
}

function FilterChips({
  options,
  active,
  onChange,
}: {
  options: string[];
  active: string;
  onChange: (value: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
    >
      {options.map((opt) => {
        const selected = opt === active;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(opt)}
            style={[styles.chip, selected && styles.chipActive]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextActive]}>
              {opt}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function StaffWorkspace({
  activeTab,
  session,
  isDemoMode,
}: StaffWorkspaceProps) {
  const { isTablet } = useResponsiveLayout();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [queueFilter, setQueueFilter] = useState("All");
  const [aptFilter, setAptFilter] = useState("All");
  const [billingFilter, setBillingFilter] = useState("All");

  const [selectedPatient, setSelectedPatient] = useState<PatientItemSummary | null>(
    previewPatients[0]
  );
  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [addPatientOpen, setAddPatientOpen] = useState(false);
  const [newPatientName, setNewPatientName] = useState("");
  const [newPatientGender, setNewPatientGender] = useState<"Male" | "Female" | "Other">("Female");
  const [newPatientDob, setNewPatientDob] = useState("1994-06-15");
  const [newPatientPhone, setNewPatientPhone] = useState("");

  const [addWalkinOpen, setAddWalkinOpen] = useState(false);
  const [walkinName, setWalkinName] = useState("");
  const [walkinDept, setWalkinDept] = useState("General Medicine");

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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isDemoMode || !session || !session.hospitalId) {
        if (isRefresh) {
          setRefreshing(true);
          setTimeout(() => setRefreshing(false), 350);
        }
        return;
      }

      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const hospitalId = session.hospitalId;
      try {
        if (activeTab === "queue") {
          const items = await listQueue(session, hospitalId);
          setQueue(items);
          queueCache.save(hospitalId, items);
        } else if (activeTab === "appointments") {
          setAppointments(await listAppointments(session, hospitalId));
        } else if (activeTab === "patients") {
          const items = await listPatients(session, hospitalId, search);
          setPatients(items);
          setSelectedPatient((prev) => prev ?? items[0] ?? null);
        } else if (activeTab === "billing") {
          setInvoices(await listInvoices(session, hospitalId));
        }
      } catch (err) {
        if (activeTab === "queue") {
          const cached = queueCache.get(hospitalId);
          if (cached) {
            setQueue(cached.items);
            const ageMin = Math.max(1, Math.round((Date.now() - cached.savedAtMs) / 60000));
            setError(`Offline — showing cached queue from ${ageMin}m ago.`);
            return;
          }
        }
        setError(err instanceof Error ? err.message : "Could not load hospital data.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, isDemoMode, search, session]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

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
      showToast(`Token #${item.tokenNumber} → ${nextStatusForAction[action]}`);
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
      showToast(`Token #${item.tokenNumber} updated`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update queue status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddWalkin = () => {
    const cleanName = walkinName.trim();
    if (!cleanName) return;
    const nextNum = String(queue.length + 1).padStart(2, "0");
    const entry: QueueItemSummary = {
      id: `q-local-${Date.now()}`,
      tokenNumber: nextNum,
      patientName: cleanName,
      departmentName: walkinDept.trim() || "General Medicine",
      status: "Waiting",
      checkedInAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setQueue((prev) => [entry, ...prev]);
    setWalkinName("");
    setAddWalkinOpen(false);
    showToast(`Issued walk-in token #${nextNum}`);
  };

  const handleAddPatient = () => {
    const cleanName = newPatientName.trim();
    if (!cleanName) return;
    const mrn = `SGH-QA${String(patients.length + 1).padStart(6, "0")}`;
    const created: PatientItemSummary = {
      id: `pat-local-${Date.now()}`,
      mrn,
      fullName: cleanName,
      gender: newPatientGender,
      dateOfBirth: newPatientDob.trim() || "1994-06-15",
      phoneNumber: newPatientPhone.trim() || undefined,
    };
    setPatients((prev) => [created, ...prev]);
    setSelectedPatient(created);
    setNewPatientName("");
    setNewPatientPhone("");
    setAddPatientOpen(false);
    showToast(`Registered ${created.fullName} (${mrn})`);
  };

  const handleCheckInAppointment = (item: AppointmentItemSummary) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, status: "CheckedIn" } : a))
    );
    showToast(`${item.patientName} checked in`);
  };

  const filteredQueue = useMemo(() => {
    if (queueFilter === "All") return queue;
    const target = queueFilter.replace(/\s+/g, "").toLowerCase();
    return queue.filter((q) => q.status.toLowerCase() === target);
  }, [queue, queueFilter]);

  const filteredAppointments = useMemo(() => {
    if (aptFilter === "All") return appointments;
    return appointments.filter((a) => a.status.toLowerCase() === aptFilter.toLowerCase());
  }, [appointments, aptFilter]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.mrn.toLowerCase().includes(q)
    );
  }, [patients, search]);

  const filteredInvoices = useMemo(() => {
    if (billingFilter === "All") return invoices;
    return invoices.filter(
      (i) => i.status.toLowerCase() === billingFilter.replace(/\s+/g, "").toLowerCase()
    );
  }, [invoices, billingFilter]);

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
      ? "Patients"
      : "Billing & Invoices";

  const subHeading = isDemoMode
    ? "Interactive preview · Synthetic records"
    : session?.hospitalId
    ? `Live hospital scope`
    : "Select a hospital context from your tenant membership";

  return (
    <View style={styles.root}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>{heading}</Text>
          <Text style={styles.pageSub}>{subHeading}</Text>
        </View>
        {activeTab === "queue" && (
          <Pressable style={styles.addBtn} onPress={() => setAddWalkinOpen(true)}>
            <Text style={styles.addBtnText}>+ Walk-in</Text>
          </Pressable>
        )}
        {activeTab === "patients" && (
          <Pressable style={styles.addBtn} onPress={() => setAddPatientOpen(true)}>
            <Text style={styles.addBtnText}>+ Register</Text>
          </Pressable>
        )}
      </View>

      {toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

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
          data={filteredQueue}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
              tintColor={colors.tealDark}
            />
          }
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={{ gap: 12, marginBottom: 4 }}>
              <View style={styles.heroStats}>
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatValue}>{queue.length}</Text>
                  <Text style={styles.heroStatLabel}>Total</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatValue}>
                    {queue.filter((q) => q.status === "Waiting").length}
                  </Text>
                  <Text style={styles.heroStatLabel}>Waiting</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={[styles.heroStatValue, { color: colors.teal }]}>
                    {queue.filter((q) => q.status === "InProgress" || q.status === "Called").length}
                  </Text>
                  <Text style={styles.heroStatLabel}>Active</Text>
                </View>
              </View>
              <FilterChips
                options={["All", "Waiting", "Called", "In Progress", "Completed"]}
                active={queueFilter}
                onChange={setQueueFilter}
              />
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
                          {isBusy ? "Saving..." : "Complete Visit"}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No queue entries match this filter.</Text>
          }
        />
      )}

      {!loading && activeTab === "appointments" && (
        <FlatList
          data={filteredAppointments}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
              tintColor={colors.tealDark}
            />
          }
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={{ marginBottom: 4 }}>
              <FilterChips
                options={["All", "Booked", "CheckedIn"]}
                active={aptFilter}
                onChange={setAptFilter}
              />
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.queueCard}>
              <View style={styles.cardRow}>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{item.patientName}</Text>
                  <Text style={styles.cardMeta}>
                    {item.doctorName} · {item.departmentName}
                  </Text>
                  <Text style={styles.cardTime}>
                    {new Date(item.startsAtUtc).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </Text>
                </View>
                <StatusPill label={item.status} />
              </View>
              {item.status.toLowerCase() === "booked" && (
                <View style={styles.actionRow}>
                  <Pressable
                    style={[styles.actionBtn, styles.actionPrimary]}
                    onPress={() => handleCheckInAppointment(item)}
                  >
                    <Text style={styles.actionPrimaryText}>Check In</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No appointments match this filter.</Text>
          }
        />
      )}

      {!loading && activeTab === "patients" && (
        <View style={[styles.patientsContainer, isTablet && styles.patientsSplit]}>
          <View style={styles.patientsListCol}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search patient name or MRN..."
              placeholderTextColor={colors.textSoft}
              value={search}
              onChangeText={setSearch}
            />
            <FlatList
              data={filteredPatients}
              keyExtractor={(item) => item.id}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void loadData(true)}
                  tintColor={colors.tealDark}
                />
              }
              contentContainerStyle={styles.listContentCompact}
              renderItem={({ item }) => {
                const selected = isTablet && selectedPatient?.id === item.id;
                const initials = item.fullName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0]?.toUpperCase() ?? "")
                  .join("");
                return (
                  <Pressable
                    onPress={() => {
                      setSelectedPatient(item);
                      if (!isTablet) setPatientModalOpen(true);
                    }}
                    style={[styles.card, selected && styles.cardSelected]}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{initials || "P"}</Text>
                    </View>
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
              <Text style={styles.detailKicker}>PATIENT PROFILE</Text>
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
                <Text style={styles.detailValue}>{selectedPatient.dateOfBirth || "—"}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Phone</Text>
                <Text style={styles.detailValue}>{selectedPatient.phoneNumber || "—"}</Text>
              </View>
            </View>
          )}
        </View>
      )}

      {!loading && activeTab === "billing" && (
        <FlatList
          data={filteredInvoices}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
              tintColor={colors.tealDark}
            />
          }
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={{ gap: 12, marginBottom: 4 }}>
              <View style={styles.heroStats}>
                <View style={styles.heroStatItem}>
                  <Text style={[styles.heroStatValue, { color: colors.teal }]}>
                    ₹{totalCollected.toFixed(0)}
                  </Text>
                  <Text style={styles.heroStatLabel}>Collected</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatValue}>₹{totalBalance.toFixed(0)}</Text>
                  <Text style={styles.heroStatLabel}>Balance Due</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatItem}>
                  <Text style={styles.heroStatValue}>{invoices.length}</Text>
                  <Text style={styles.heroStatLabel}>Invoices</Text>
                </View>
              </View>
              <FilterChips
                options={["All", "Paid", "Partially Paid", "Pending"]}
                active={billingFilter}
                onChange={setBillingFilter}
              />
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
            <Text style={styles.emptyText}>No invoices match this filter.</Text>
          }
        />
      )}

      {/* Mobile Patient Detail Sheet */}
      <Modal visible={patientModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.detailKicker}>PATIENT PROFILE</Text>
            <Text style={styles.detailName}>{selectedPatient?.fullName}</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>MRN</Text>
              <Text style={styles.detailValue}>{selectedPatient?.mrn}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Gender</Text>
              <Text style={styles.detailValue}>{selectedPatient?.gender || "—"}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date of Birth</Text>
              <Text style={styles.detailValue}>{selectedPatient?.dateOfBirth || "—"}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Phone</Text>
              <Text style={styles.detailValue}>{selectedPatient?.phoneNumber || "—"}</Text>
            </View>
            <Pressable
              style={[styles.actionBtn, styles.actionPrimary, styles.modalFullBtn]}
              onPress={() => setPatientModalOpen(false)}
            >
              <Text style={styles.actionPrimaryText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Add Walk-in Token Modal */}
      <Modal visible={addWalkinOpen} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Add Walk-in Patient</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Patient full name"
                placeholderTextColor={colors.textSoft}
                value={walkinName}
                onChangeText={setWalkinName}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Department (e.g. General Medicine)"
                placeholderTextColor={colors.textSoft}
                value={walkinDept}
                onChangeText={setWalkinDept}
              />
              <View style={styles.modalBtnRow}>
                <Pressable
                  style={[styles.actionBtn, styles.actionSecondary, { flex: 1, alignItems: "center" }]}
                  onPress={() => setAddWalkinOpen(false)}
                >
                  <Text style={styles.actionSecondaryText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.actionBtn, styles.actionPrimary, { flex: 1, alignItems: "center" }]}
                  onPress={handleAddWalkin}
                >
                  <Text style={styles.actionPrimaryText}>Issue Token</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Register Patient Modal */}
      <Modal visible={addPatientOpen} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Register New Patient</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Full name"
                placeholderTextColor={colors.textSoft}
                value={newPatientName}
                onChangeText={setNewPatientName}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Date of birth (YYYY-MM-DD)"
                placeholderTextColor={colors.textSoft}
                value={newPatientDob}
                onChangeText={setNewPatientDob}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Phone number (optional)"
                placeholderTextColor={colors.textSoft}
                keyboardType="phone-pad"
                value={newPatientPhone}
                onChangeText={setNewPatientPhone}
              />
              <View style={styles.genderRow}>
                {(["Female", "Male", "Other"] as const).map((g) => (
                  <Pressable
                    key={g}
                    onPress={() => setNewPatientGender(g)}
                    style={[styles.chip, newPatientGender === g && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, newPatientGender === g && styles.chipTextActive]}>
                      {g}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.modalBtnRow}>
                <Pressable
                  style={[styles.actionBtn, styles.actionSecondary, { flex: 1, alignItems: "center" }]}
                  onPress={() => setAddPatientOpen(false)}
                >
                  <Text style={styles.actionSecondaryText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.actionBtn, styles.actionPrimary, { flex: 1, alignItems: "center" }]}
                  onPress={handleAddPatient}
                >
                  <Text style={styles.actionPrimaryText}>Register</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 10,
  },
  pageTitle: { fontSize: 23, fontWeight: "800", color: colors.text, letterSpacing: -0.3 },
  pageSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  addBtn: {
    backgroundColor: colors.navy,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addBtnText: { color: colors.teal, fontWeight: "800", fontSize: 13 },
  toast: {
    backgroundColor: colors.navy,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  toastText: { color: "#ffffff", fontSize: 13, fontWeight: "600", textAlign: "center" },
  errorBanner: {
    backgroundColor: colors.dangerBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  errorText: { color: colors.dangerText, fontSize: 13 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingBottom: 28, gap: 10 },
  listContentCompact: { paddingBottom: 28, gap: 10, paddingTop: 10 },

  heroStats: {
    backgroundColor: colors.navy,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#091d27",
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  heroStatItem: { flex: 1, alignItems: "center" },
  heroStatValue: { color: "#ffffff", fontSize: 22, fontWeight: "800" },
  heroStatLabel: { color: "#9ec0cf", fontSize: 11, fontWeight: "700", marginTop: 2, letterSpacing: 0.5 },
  heroDivider: { width: 1, height: 30, backgroundColor: "rgba(255,255,255,0.14)" },

  chipsRow: { flexDirection: "row", gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted },
  chipTextActive: { color: colors.teal },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#091d27",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  queueCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
    shadowColor: "#091d27",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardSelected: { borderColor: colors.tealDark, backgroundColor: colors.tealSoft },
  tokenCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenText: { color: colors.teal, fontWeight: "800", fontSize: 15 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.tealDark, fontWeight: "800", fontSize: 15 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  cardMeta: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  cardTime: { fontSize: 11.5, color: colors.textSoft, marginTop: 2 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillDot: { width: 6, height: 6, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: "700" },

  actionRow: {
    flexDirection: "row",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  actionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: "center",
  },
  actionPrimary: { backgroundColor: colors.teal },
  actionPrimaryText: { color: colors.navyDeep, fontSize: 13, fontWeight: "800" },
  actionSecondary: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionSecondaryText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  emptyText: { textAlign: "center", color: colors.textMuted, marginTop: 32, fontSize: 14 },

  patientsContainer: { flex: 1 },
  patientsSplit: { flexDirection: "row", gap: 16 },
  patientsListCol: { flex: 1 },
  searchInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.text,
  },
  detailPane: {
    width: 320,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignSelf: "flex-start",
    gap: 12,
  },
  detailKicker: { fontSize: 10, fontWeight: "800", color: colors.tealDark, letterSpacing: 1.2 },
  detailName: { fontSize: 21, fontWeight: "800", color: colors.text },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  detailLabel: { fontSize: 13, color: colors.textMuted },
  detailValue: { fontSize: 13, fontWeight: "700", color: colors.text },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 29, 39, 0.55)",
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: "flex-end",
    padding: 16,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    gap: 12,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  modalTitle: { fontSize: 19, fontWeight: "800", color: colors.text },
  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  modalFullBtn: { marginTop: 8, alignItems: "center" },
  genderRow: { flexDirection: "row", gap: 8 },
});
