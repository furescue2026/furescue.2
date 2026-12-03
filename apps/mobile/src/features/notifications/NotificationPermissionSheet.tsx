import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PawMark } from "@/components/brand";
import { BellIcon, CheckIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";

import { useNotificationPermissionPrompt } from "./useNotificationPermissionPrompt";

const PERKS = [
  "Rescue updates on the reports you send",
  "Progress on your adoption applications",
  "New messages from rescuers and adopters",
];

/**
 * Brand-designed explainer shown before the OS notification dialog. The system
 * alert itself cannot be styled, so this is the pre-permission prompt.
 */
export function NotificationPermissionSheet() {
  const { visible, busy, allow, dismiss } = useNotificationPermissionPrompt();

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => void dismiss()}
    >
      <View style={styles.root}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Close notification prompt"
          onPress={() => void dismiss()}
        />

        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.markWrap}>
            <PawMark size={46} />
            <View style={styles.markBell}>
              <BellIcon size={13} color={Brand.moss} />
            </View>
          </View>

          <Text style={styles.eyebrow}>FURESCUE UPDATES</Text>
          <Text style={styles.title}>Be there when it matters</Text>
          <Text style={styles.body}>
            Turn on notifications so the right news reaches you the moment it
            happens — a report that needs help, an application moving forward,
            or a message waiting for you.
          </Text>

          <View style={styles.perks}>
            {PERKS.map((perk) => (
              <View key={perk} style={styles.perk}>
                <View style={styles.perkIcon}>
                  <CheckIcon size={11} color={Brand.moss} strokeWidth={2.6} />
                </View>
                <Text style={styles.perkText}>{perk}</Text>
              </View>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={() => void allow()}
            style={({ pressed }) => [
              styles.primary,
              pressed && styles.pressed,
              busy && styles.primaryBusy,
            ]}
          >
            {busy ? (
              <ActivityIndicator color={Brand.paper2} />
            ) : (
              <Text style={styles.primaryText}>Allow notifications</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => void dismiss()}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryText}>Not now</Text>
          </Pressable>

          <Text style={styles.note}>
            You can change this anytime in your device settings.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(16, 36, 26, 0.48)",
  },
  card: {
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
    borderRadius: 26,
    backgroundColor: Brand.paper,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  markWrap: {
    alignSelf: "center",
    marginBottom: 18,
  },
  markBell: {
    position: "absolute",
    right: -7,
    bottom: -7,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Brand.sand,
    borderWidth: 1,
    borderColor: Brand.line,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontFamily: FontFamily.semibold,
    fontSize: 9,
    letterSpacing: 1.5,
    textAlign: "center",
    color: Brand.moss,
    marginBottom: 8,
  },
  title: {
    fontFamily: FontFamily.displayItalic,
    fontSize: 29,
    lineHeight: 33,
    letterSpacing: -0.4,
    textAlign: "center",
    color: Brand.ink,
  },
  body: {
    marginTop: 10,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    color: Brand.ink55,
  },
  perks: {
    marginTop: 18,
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: Brand.paper2,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  perk: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  perkIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Brand.sand,
    alignItems: "center",
    justifyContent: "center",
  },
  perkText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    lineHeight: 16,
    color: Brand.ink70,
  },
  primary: {
    marginTop: 18,
    height: 50,
    borderRadius: 999,
    backgroundColor: Brand.moss,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBusy: { opacity: 0.75 },
  primaryText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13.5,
    letterSpacing: 0.2,
    color: Brand.paper2,
  },
  secondary: {
    marginTop: 6,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.ink70,
  },
  note: {
    marginTop: 2,
    fontFamily: FontFamily.sans,
    fontSize: 10,
    lineHeight: 14,
    textAlign: "center",
    color: Brand.ink55,
  },
  pressed: { opacity: 0.7 },
});
