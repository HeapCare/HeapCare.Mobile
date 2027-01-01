import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BrandMark } from "./BrandMark";
import { colors } from "../theme/tokens";

interface BiometricLockOverlayProps {
  userLabel: string;
  onUnlock: () => void;
  onSignOut: () => void;
}

export function BiometricLockOverlay({
  userLabel,
  onUnlock,
  onSignOut,
}: BiometricLockOverlayProps) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <BrandMark size={48} />
        <Text style={styles.title}>Session Locked</Text>
        <Text style={styles.subtitle}>
          For patient privacy on shared devices, unlock {userLabel} to continue.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={onUnlock}>
          <Text style={styles.primaryText}>Unlock Workspace</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={onSignOut}>
          <Text style={styles.secondaryText}>Sign out</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.navy,
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 8,
  },
  primaryBtn: {
    width: "100%",
    backgroundColor: colors.teal,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 15,
  },
  secondaryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  secondaryText: {
    color: colors.textMuted,
    fontWeight: "600",
    fontSize: 13.5,
  },
});
