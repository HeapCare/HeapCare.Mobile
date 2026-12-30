import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { appConfig } from "../config/env";
import { colors, useResponsiveLayout } from "../theme/tokens";
import { BrandMark } from "../components/BrandMark";

interface LoginScreenProps {
  loading: boolean;
  error: string | null;
  onSignIn: () => void;
  onStartPreview: (mode: "staff" | "patient") => void;
}

export function LoginScreen({
  loading,
  error,
  onSignIn,
  onStartPreview,
}: LoginScreenProps) {
  const { isTablet } = useResponsiveLayout();

  return (
    <SafeAreaView style={styles.root}>
      <View style={[styles.card, isTablet && styles.cardTablet]}>
        <View style={styles.brandHeader}>
          <BrandMark size={isTablet ? 58 : 48} />
          <View>
            <Text style={styles.title}>HeapCare</Text>
            <Text style={styles.subtitle}>Mobile &amp; Tablet Workspace</Text>
          </View>
        </View>

        <Text style={styles.headline}>
          One login for clinical teams and patients.
        </Text>
        <Text style={styles.description}>
          Sign in securely with your HeapCare identity to automatically open your
          Staff Clinical Workspace or Patient Portal on phone or tablet.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Pressable
          style={[styles.primaryBtn, loading && styles.btnDisabled]}
          onPress={onSignIn}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.navyDeep} />
          ) : (
            <Text style={styles.primaryBtnText}>Sign in with HeapCare</Text>
          )}
        </Pressable>

        <View style={styles.dividerRow}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>OR EXPLORE LAYOUT</Text>
          <View style={styles.line} />
        </View>

        <View style={styles.previewRow}>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => onStartPreview("staff")}
            disabled={loading}
          >
            <Text style={styles.secondaryBtnText}>Staff Preview</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => onStartPreview("patient")}
            disabled={loading}
          >
            <Text style={styles.secondaryBtnText}>Patient Preview</Text>
          </Pressable>
        </View>

        <Text style={styles.metaText}>
          Auth: {appConfig.oidcAuthority}
          {"\n"}
          API: {appConfig.apiBaseUrl}
          {"\n"}
          Sandbox preview uses synthetic data only.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.navyDeep,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 26,
    gap: 14,
  },
  cardTablet: {
    maxWidth: 520,
    padding: 36,
  },
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 4,
  },
  title: { fontSize: 26, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 12, fontWeight: "700", color: colors.tealDark, letterSpacing: 0.6 },
  headline: { fontSize: 20, fontWeight: "800", color: colors.text, lineHeight: 27 },
  description: { fontSize: 14, color: colors.textMuted, lineHeight: 21 },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: colors.dangerText, fontSize: 13 },
  primaryBtn: {
    backgroundColor: colors.teal,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: colors.navyDeep, fontSize: 15, fontWeight: "800" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 4 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 10, fontWeight: "700", color: colors.textSoft, letterSpacing: 1 },
  previewRow: { flexDirection: "row", gap: 10 },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    backgroundColor: colors.bg,
  },
  secondaryBtnText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  metaText: {
    marginTop: 6,
    fontSize: 11,
    color: colors.textSoft,
    textAlign: "center",
    lineHeight: 17,
  },
});
