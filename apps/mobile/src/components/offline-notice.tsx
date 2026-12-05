import { usePathname, useRouter, type Href } from "expo-router";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PawIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";
import { useNetworkStatus } from "@/features/reports/useNetworkStatus";

/** Screens where the user must be able to work while offline. */
const REPORT_PATHS = new Set(["/report", "/new-report"]);

/**
 * Full-screen offline gate. Mounted once at the root, it covers every screen
 * (tabs, stacked screens, modals) while the device is offline, showing only a
 * message and a "Report an animal" button that opens the report form. The form
 * itself is never covered, so an offline report can still be filled in and
 * saved for automatic delivery.
 */
export function OfflineOverlay() {
  const { online, checking } = useNetworkStatus();
  const pathname = usePathname();
  const router = useRouter();

  const visible =
    !checking && !online && !REPORT_PATHS.has(pathname ?? "");

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => undefined}
    >
      <View style={styles.root}>
        <SafeAreaView style={styles.flex}>
          <View style={styles.content}>
            <View style={styles.icon}>
              <PawIcon size={28} color={Brand.paper} />
            </View>
            <Text style={styles.eyebrow}>No connection</Text>
            <Text style={styles.title}>You're offline</Text>
            <Text style={styles.body}>
              There's no internet right now. A report you send stays safely on
              this device and goes out automatically as soon as you reconnect.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Report an animal"
              onPress={() => router.push("/new-report" as Href)}
              style={({ pressed }) => [
                styles.button,
                pressed && styles.pressed,
              ]}
            >
              <PawIcon size={18} color={Brand.paper} />
              <Text style={styles.buttonText}>Report an animal</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 48,
    gap: 10,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.clay,
  },
  eyebrow: {
    marginTop: 10,
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: Brand.clay,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 34,
    textAlign: "center",
    color: Brand.ink,
  },
  body: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    color: Brand.ink70,
  },
  button: {
    marginTop: 18,
    width: "100%",
    maxWidth: 340,
    height: 52,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: Brand.forest,
  },
  buttonText: {
    fontFamily: FontFamily.semibold,
    fontSize: 15,
    color: Brand.paper,
  },
  pressed: { opacity: 0.85 },
});
