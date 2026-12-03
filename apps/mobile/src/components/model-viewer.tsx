import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { CloseIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";

/**
 * Full-screen 3D viewer for a Tripo `.glb` model. Google's `<model-viewer>`
 * runs inside a WebView so the model can be rotated and zoomed on the phone.
 */
export function ModelViewer({
  visible,
  modelUrl,
  title,
  onClose,
}: {
  visible: boolean;
  modelUrl: string | null;
  title: string;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible && Boolean(modelUrl)}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close 3D view"
            onPress={onClose}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <CloseIcon size={18} color={Brand.ink} />
          </Pressable>
        </View>

        {visible && modelUrl ? (
          <WebView
            originWhitelist={["*"]}
            source={{ html: viewerHtml(modelUrl) }}
            style={styles.web}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            startInLoadingState
          />
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function viewerHtml(modelUrl: string): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <style>
      html, body { margin: 0; height: 100%; background: #f4f1e8; }
      #model { width: 100%; height: 100%; background: #f4f1e8; }
    </style>
    <script type="module" src="https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js"></script>
  </head>
  <body>
    <model-viewer
      id="model"
      camera-controls
      auto-rotate
      touch-action="pan-y"
      shadow-intensity="1"
      exposure="1"
      alt="3D model of the animal"
    ></model-viewer>
    <script>
      document.getElementById("model").src = ${JSON.stringify(modelUrl)};
    </script>
  </body>
</html>`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Brand.line,
  },
  title: {
    flex: 1,
    fontFamily: FontFamily.sans,
    fontSize: 16,
    fontWeight: "600",
    color: Brand.ink,
  },
  close: {
    height: 32,
    width: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: Brand.sand,
  },
  web: { flex: 1, backgroundColor: Brand.paper2 },
  pressed: { opacity: 0.7 },
});
