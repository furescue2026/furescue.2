import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { reportSync } from "@/data";
import { Brand, FontFamily } from "@/constants/theme";

/**
 * Non-blocking banner that confirms a saved report was delivered in the
 * background. Listens to the sync coordinator so it works from any screen.
 */
export function ReportSyncToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return reportSync.subscribe((event) => {
      if (event.type === "synced") {
        setMessage(`Report ${event.report.reportCode} was sent`);
      } else if (event.type === "failed") {
        setMessage("We'll keep trying to send your saved report");
      } else {
        return;
      }

      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(null), 4_500);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      style={styles.wrap}
      accessibilityRole="alert"
    >
      <View style={styles.toast}>
        <View style={styles.dot} />
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 54,
    left: 16,
    right: 16,
    zIndex: 1000,
    alignItems: "center",
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    maxWidth: 460,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: Brand.ink,
    shadowColor: "#10231A",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Brand.clay,
  },
  text: {
    flexShrink: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: Brand.paper,
  },
});
