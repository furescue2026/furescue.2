import type { StyleProp, ViewStyle } from "react-native";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { LocateIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  locating?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared map chrome so every map (Explore and the resident report form) uses
 * the same zoom-in, zoom-out and "my location" buttons.
 */
export function MapControls({
  onZoomIn,
  onZoomOut,
  onLocate,
  locating = false,
  style,
}: MapControlsProps) {
  return (
    <View style={[styles.stack, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Zoom in"
        onPress={onZoomIn}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.glyph}>+</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Zoom out"
        onPress={onZoomOut}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.glyph}>−</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Show my location"
        onPress={onLocate}
        disabled={locating}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.pressed,
          locating && styles.disabled,
        ]}
      >
        {locating ? (
          <ActivityIndicator size="small" color={Brand.moss} />
        ) : (
          <LocateIcon size={18} color={Brand.moss} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 8,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10231A",
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  glyph: {
    marginTop: -1,
    fontFamily: FontFamily.medium,
    fontSize: 20,
    lineHeight: 22,
    color: Brand.moss,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
});
