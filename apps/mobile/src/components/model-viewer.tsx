import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { CloseIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";

type ViewerStatus = "loading" | "ready" | "error";

/**
 * Full-screen 3D viewer for a Tripo `.glb` model. Google's `<model-viewer>`
 * runs inside a WebView so the model can be rotated and zoomed on the phone.
 * The thumbnail is used as a poster so the sheet shows something immediately
 * while the (often 40 MB) model streams.
 */
export function ModelViewer({
  visible,
  modelUrl,
  posterUrl,
  title,
  onClose,
}: {
  visible: boolean;
  modelUrl: string | null;
  posterUrl?: string | null;
  title: string;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<ViewerStatus>("loading");
  const [progress, setProgress] = useState(0);
  // model-viewer can emit a late "error" (for example a stale poster image)
  // after the model itself rendered. Once loaded, keep showing the model.
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    loadedRef.current = false;
    setStatus("loading");
    setProgress(0);
  }, [visible, modelUrl]);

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
          <View style={styles.stage}>
            <WebView
              originWhitelist={["*"]}
              source={{ html: viewerHtml(modelUrl, posterUrl ?? null) }}
              style={styles.web}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              cacheEnabled
              androidLayerType="hardware"
              scrollEnabled={false}
              overScrollMode="never"
              bounces={false}
              onMessage={(event) => {
                try {
                  const message = JSON.parse(event.nativeEvent.data) as {
                    type?: string;
                    progress?: number;
                  };
                  if (message.type === "progress") {
                    setProgress(Math.round(message.progress ?? 0));
                  } else if (message.type === "load") {
                    loadedRef.current = true;
                    setStatus("ready");
                  } else if (message.type === "error" && !loadedRef.current) {
                    setStatus("error");
                  }
                } catch {
                  // Ignore messages that are not ours.
                }
              }}
              onError={() => {
                if (!loadedRef.current) setStatus("error");
              }}
            />

            {status === "loading" ? (
              <View pointerEvents="none" style={styles.status}>
                <ActivityIndicator size="small" color={Brand.clay} />
                <Text style={styles.statusText}>
                  {progress > 0
                    ? `Loading 3D model… ${progress}%`
                    : "Loading 3D model…"}
                </Text>
              </View>
            ) : null}

            {status === "error" ? (
              <View style={styles.error}>
                <Text style={styles.errorText}>
                  This 3D model could not be loaded. Close and try again.
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function viewerHtml(modelUrl: string, posterUrl: string | null): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <style>
      html, body {
        margin: 0;
        height: 100%;
        background: #f4f1e8;
        overflow: hidden;
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
      }
      #model { width: 100%; height: 100%; background: #f4f1e8; touch-action: none; }
    </style>
    <link rel="preload" href="${modelUrl}" as="fetch" crossorigin />
    <script>
      // High-DPI phones render the canvas at 3x, which makes orbiting choppy.
      // Cap the pixel ratio before model-viewer reads it.
      try {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        Object.defineProperty(window, "devicePixelRatio", { get: () => dpr });
      } catch {}
    </script>
    <script type="module" src="https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer.min.js"></script>
  </head>
  <body>
    <model-viewer
      id="model"
      camera-controls
      auto-rotate
      loading="eager"
      reveal="auto"
      interaction-prompt="none"
      touch-action="none"
      environment-image="neutral"
      shadow-intensity="0.35"
      exposure="1"
      alt="3D model of the animal"
    ></model-viewer>
    <script>
      const view = document.getElementById("model");
      const poster = ${JSON.stringify(posterUrl)};
      let loaded = false;
      const send = (message) => {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify(message));
        }
      };
      view.addEventListener("progress", (event) => {
        send({ type: "progress", progress: event.detail.totalProgress });
      });
      view.addEventListener("load", () => {
        loaded = true;
        send({ type: "load" });
      });
      // Ignore late errors once the model is on screen (stale poster/texture).
      view.addEventListener("error", () => {
        if (!loaded) send({ type: "error" });
      });
      // Stop the idle spin as soon as the user grabs the model so the drag is
      // purely theirs (no auto-rotate fighting the gesture).
      view.addEventListener("pointerdown", () => {
        view.removeAttribute("auto-rotate");
      }, { once: true });
      if (poster) view.setAttribute("poster", poster);
      view.src = ${JSON.stringify(modelUrl)};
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
  stage: { flex: 1 },
  web: { flex: 1, backgroundColor: Brand.paper2 },
  status: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.92)",
  },
  statusText: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    color: Brand.ink,
  },
  error: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: Brand.paper2,
  },
  errorText: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    textAlign: "center",
    color: Brand.ink,
    opacity: 0.65,
  },
  pressed: { opacity: 0.7 },
});
