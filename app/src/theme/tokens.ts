import { useWindowDimensions } from "react-native";

export const colors = {
  navyDeep: "#091d27",
  navy: "#102e3a",
  navyLight: "#194352",
  teal: "#62d7c2",
  tealDark: "#0e827c",
  tealSoft: "#e3f5f1",
  blue: "#0f5ea8",
  bg: "#f4f7fa",
  surface: "#ffffff",
  border: "#dce5ed",
  text: "#10243a",
  textMuted: "#5a7184",
  textSoft: "#889fb0",
  successBg: "#e6f6ec",
  successText: "#14532d",
  warningBg: "#fef7e6",
  warningText: "#7c510a",
  dangerBg: "#fdecec",
  dangerText: "#8f1d1d",
} as const;

export interface ResponsiveLayout {
  width: number;
  height: number;
  isTablet: boolean;
  isWideTablet: boolean;
  isLandscape: boolean;
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    isTablet: width >= 768,
    isWideTablet: width >= 1024,
    isLandscape: width > height,
  };
}
