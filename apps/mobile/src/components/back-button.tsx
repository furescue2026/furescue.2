import { Pressable, StyleSheet } from "react-native";

import { ChevronLeftIcon } from "@/components/icons";
import { Brand } from "@/constants/theme";

/**
 * One back affordance for every pushed screen, resident or rescuer: a bordered
 * paper circle holding a single chevron. Colors can be overridden when the
 * screen uses a themed surface (for example the chat wallpaper).
 */
export function BackButton({
  onPress,
  label = "Go back",
  iconSize = 18,
  color = Brand.ink,
  backgroundColor = Brand.paper,
  borderColor = Brand.line,
}: {
  onPress: () => void;
  label?: string;
  iconSize?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor },
        pressed && styles.pressed,
      ]}
    >
      <ChevronLeftIcon size={iconSize} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.6,
  },
});
