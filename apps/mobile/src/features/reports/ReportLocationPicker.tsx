import { useEffect, useRef, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import type { WebViewMessageEvent } from "react-native-webview";

import type { Coordinates } from "@/domain/report-submission";

interface ReportLocationPickerProps {
  value: Coordinates | null;
  onPick: (coordinates: Coordinates) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Keyless Leaflet map for pinning a report location. Uses a WebView instead of
 * `react-native-maps` because Android release builds crash when the Google Maps
 * SDK mounts without an API key.
 */
export function ReportLocationPicker({
  value,
  onPick,
  style,
}: ReportLocationPickerProps) {
  const webRef = useRef<WebView<{}>>(null);
  const [ready, setReady] = useState(false);

  const send = (script: string) => {
    webRef.current?.injectJavaScript(`${script}; true;`);
  };

  useEffect(() => {
    if (!ready || !value) return;
    send(
      `window.__furescuePicker && window.__furescuePicker.setPoint(${value.latitude}, ${value.longitude})`,
    );
  }, [ready, value]);

  const handleMessage = (event: WebViewMessageEvent) => {
    let message: {
      type?: string;
      latitude?: number;
      longitude?: number;
    };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    if (message.type === "ready") {
      setReady(true);
      return;
    }

    if (
      message.type === "pick" &&
      typeof message.latitude === "number" &&
      typeof message.longitude === "number"
    ) {
      onPick({ latitude: message.latitude, longitude: message.longitude });
    }
  };

  return (
    <WebView
      ref={webRef}
      originWhitelist={["*"]}
      source={{ html: PICKER_HTML }}
      style={style}
      onMessage={handleMessage}
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      bounces={false}
      setSupportMultipleWindows={false}
    />
  );
}

const PICKER_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body, #map { height: 100%; margin: 0; background: #eef6ef; }
      .leaflet-container { font-family: -apple-system, system-ui, sans-serif; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      (function () {
        var map;
        var marker = null;

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function pickAt(latlng) {
          if (!marker) {
            marker = L.marker(latlng, { draggable: true }).addTo(map);
            marker.on("dragend", function () {
              var position = marker.getLatLng();
              post({
                type: "pick",
                latitude: position.lat,
                longitude: position.lng,
              });
            });
            map.setView(latlng, 16);
          } else {
            marker.setLatLng(latlng);
          }
        }

        function init() {
          if (!window.L) {
            setTimeout(init, 100);
            return;
          }

          map = L.map("map", { zoomControl: true }).setView([7.0731, 125.6128], 13);
          L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
            { maxZoom: 19, attribution: "Esri" },
          ).addTo(map);

          map.on("click", function (event) {
            pickAt(event.latlng);
            post({
              type: "pick",
              latitude: event.latlng.lat,
              longitude: event.latlng.lng,
            });
          });

          window.__furescuePicker = { setPoint: pickAt };
          post({ type: "ready" });
        }

        init();
      })();
    </script>
  </body>
</html>`;
