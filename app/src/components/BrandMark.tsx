import React from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../theme/tokens";

interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 40 }: BrandMarkProps) {
  const radius = Math.round(size * 0.26);
  const barW = Math.round(size * 0.16);
  const barH = Math.round(size * 0.56);
  const crossW = Math.round(size * 0.54);
  const crossH = Math.round(size * 0.15);

  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: radius }]}>
      <View style={styles.hWrap}>
        <View style={[styles.pillar, { width: barW, height: barH }]} />
        <View style={[styles.cross, { width: crossW, height: crossH }]} />
        <View style={[styles.pillar, { width: barW, height: barH }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: "rgba(98, 215, 194, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  hWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  pillar: {
    backgroundColor: colors.teal,
    borderRadius: 2,
    marginHorizontal: 4,
  },
  cross: {
    position: "absolute",
    backgroundColor: "#ffffff",
    borderRadius: 2,
  },
});
