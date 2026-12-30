import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { WorkspaceMode } from "../auth/jwt";
import { colors, useResponsiveLayout } from "../theme/tokens";
import { BrandMark } from "./BrandMark";

export interface NavTab {
  key: string;
  label: string;
  shortLabel?: string;
}

interface ResponsiveShellProps {
  workspace: WorkspaceMode;
  onSwitchWorkspace: (mode: WorkspaceMode) => void;
  tabs: NavTab[];
  activeTab: string;
  onSelectTab: (key: string) => void;
  userLabel: string;
  isDemoMode: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function ResponsiveShell({
  workspace,
  onSwitchWorkspace,
  tabs,
  activeTab,
  onSelectTab,
  userLabel,
  isDemoMode,
  onSignOut,
  children,
}: ResponsiveShellProps) {
  const { isTablet } = useResponsiveLayout();

  const workspaceSwitch = (
    <View style={styles.switchWrap}>
      {(["staff", "patient"] as WorkspaceMode[]).map((mode) => {
        const active = workspace === mode;
        return (
          <Pressable
            key={mode}
            accessibilityRole="button"
            onPress={() => onSwitchWorkspace(mode)}
            style={[styles.switchBtn, active && styles.switchBtnActive]}
          >
            <Text style={[styles.switchText, active && styles.switchTextActive]}>
              {mode === "staff" ? "Staff" : "Patient"}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (isTablet) {
    return (
      <SafeAreaView style={styles.tabletRoot} edges={["top", "bottom", "left", "right"]}>
        <View style={styles.sidebar}>
          <View style={styles.brandRow}>
            <BrandMark size={38} />
            <View>
              <Text style={styles.brandTitle}>HeapCare</Text>
              <Text style={styles.brandSub}>
                {workspace === "staff" ? "CLINICAL OPS" : "PATIENT PORTAL"}
              </Text>
            </View>
          </View>

          <View style={styles.sidebarSwitch}>{workspaceSwitch}</View>

          <View style={styles.sidebarNav}>
            {tabs.map((tab) => {
              const selected = tab.key === activeTab;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => onSelectTab(tab.key)}
                  style={[styles.sideTab, selected && styles.sideTabActive]}
                >
                  <Text style={[styles.sideTabText, selected && styles.sideTabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.sidebarFooter}>
            {isDemoMode && <Text style={styles.demoBadge}>PREVIEW DATA</Text>}
            <Text style={styles.userEmail} numberOfLines={1}>
              {userLabel}
            </Text>
            <Pressable style={styles.signOutSideBtn} onPress={onSignOut}>
              <Text style={styles.signOutSideText}>Sign out</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.tabletMain}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.phoneRoot} edges={["top", "bottom"]}>
      <View style={styles.phoneHeader}>
        <View style={styles.brandRowCompact}>
          <BrandMark size={32} />
          <View>
            <Text style={styles.brandTitleDark}>HeapCare</Text>
            <Text style={styles.phoneSub}>
              {isDemoMode ? "Preview · Synthetic data" : userLabel}
            </Text>
          </View>
        </View>
        <View style={styles.phoneHeaderRight}>
          {workspaceSwitch}
          <Pressable style={styles.signOutBtn} onPress={onSignOut}>
            <Text style={styles.signOutText}>Exit</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.phoneBody}>{children}</View>

      <View style={styles.bottomNav}>
        {tabs.map((tab) => {
          const selected = tab.key === activeTab;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onSelectTab(tab.key)}
              style={[styles.bottomTab, selected && styles.bottomTabActive]}
            >
              <Text
                style={[styles.bottomTabText, selected && styles.bottomTabTextActive]}
                numberOfLines={1}
              >
                {tab.shortLabel ?? tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabletRoot: { flex: 1, flexDirection: "row", backgroundColor: colors.bg },
  sidebar: {
    width: 248,
    backgroundColor: colors.navy,
    paddingHorizontal: 18,
    paddingVertical: 20,
    justifyContent: "flex-start",
    borderRightWidth: 1,
    borderRightColor: "#1d4252",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandTitle: { color: "#ffffff", fontSize: 19, fontWeight: "800" },
  brandSub: { color: colors.teal, fontSize: 10, fontWeight: "700", letterSpacing: 1.2 },
  sidebarSwitch: { marginTop: 22 },
  sidebarNav: { marginTop: 24, gap: 6, flex: 1 },
  sideTab: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10 },
  sideTabActive: { backgroundColor: colors.navyLight },
  sideTabText: { color: "#c4d6e0", fontSize: 15, fontWeight: "600" },
  sideTabTextActive: { color: "#ffffff", fontWeight: "700" },
  sidebarFooter: { borderTopWidth: 1, borderTopColor: "#21495b", paddingTop: 14, gap: 8 },
  demoBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(98,215,194,0.16)",
    color: colors.teal,
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    letterSpacing: 0.8,
  },
  userEmail: { color: "#d5e4ec", fontSize: 12 },
  signOutSideBtn: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  signOutSideText: { color: "#ffffff", fontWeight: "600", fontSize: 13 },
  tabletMain: { flex: 1, backgroundColor: colors.bg },

  phoneRoot: { flex: 1, backgroundColor: colors.bg },
  phoneHeader: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brandRowCompact: { flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 1 },
  brandTitleDark: { color: colors.text, fontSize: 16, fontWeight: "800" },
  phoneSub: { color: colors.textMuted, fontSize: 10 },
  phoneHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  signOutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  signOutText: { color: colors.text, fontSize: 12, fontWeight: "600" },
  phoneBody: { flex: 1 },

  switchWrap: {
    flexDirection: "row",
    backgroundColor: "rgba(15, 47, 61, 0.12)",
    borderRadius: 9,
    padding: 2,
  },
  switchBtn: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 7 },
  switchBtnActive: { backgroundColor: colors.teal },
  switchText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  switchTextActive: { color: colors.navyDeep },

  bottomNav: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  bottomTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 10,
  },
  bottomTabActive: { backgroundColor: colors.tealSoft },
  bottomTabText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  bottomTabTextActive: { color: colors.tealDark, fontWeight: "700" },
});
