import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/tokens";
import { BrandMark } from "./BrandMark";

interface SplashLoaderProps {
  message?: string;
  onCancel?: () => void;
}

export function SplashLoader({
  message = "Starting HeapCare workspace...",
  onCancel,
}: SplashLoaderProps) {
  const pulse = useRef(new Animated.Value(0.88)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.88,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const spinAnim = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    pulseAnim.start();
    spinAnim.start();

    return () => {
      pulseAnim.stop();
      spinAnim.stop();
    };
  }, [pulse, spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.logoWrap, { transform: [{ scale: pulse }] }]}>
        <BrandMark size={84} />
      </Animated.View>

      <Text style={styles.title}>HeapCare</Text>
      <Text style={styles.subtitle}>HOSPITAL WORKSPACE</Text>

      <View style={styles.loaderArea}>
        <Animated.View style={[styles.spinner, { transform: [{ rotate }] }]} />
        <Text style={styles.message}>{message}</Text>
        {onCancel && (
          <Pressable onPress={onCancel} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.navyDeep,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  logoWrap: {
    shadowColor: colors.teal,
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  title: {
    marginTop: 22,
    fontSize: 32,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.teal,
    letterSpacing: 3,
  },
  loaderArea: {
    marginTop: 42,
    alignItems: "center",
    gap: 14,
  },
  spinner: {
    width: 30,
    height: 30,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: "rgba(98, 215, 194, 0.22)",
    borderTopColor: colors.teal,
  },
  message: {
    fontSize: 13,
    color: "#9ec0cf",
    fontWeight: "500",
    textAlign: "center",
    maxWidth: 320,
    lineHeight: 19,
  },
  cancelBtn: {
    marginTop: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(158, 192, 207, 0.35)",
  },
  cancelText: {
    color: "#9ec0cf",
    fontSize: 13,
    fontWeight: "600",
  },
});
