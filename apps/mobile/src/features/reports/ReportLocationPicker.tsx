import { useEffect, useRef, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import type { WebViewMessageEvent } from "react-native-webview";

import type { Coordinates } from "@/domain/report-submission";

import { LEAFLET_CSS, LEAFLET_JS } from "@/features/explore/leaflet-assets";
import { OFFLINE_BASEMAPS } from "@/features/explore/offline-basemap";

import { useNetworkStatus } from "./useNetworkStatus";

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
  const { online } = useNetworkStatus();

  const send = (script: string) => {
    webRef.current?.injectJavaScript(`${script}; true;`);
  };

  useEffect(() => {
    if (!ready || !value) return;
    send(
      `window.__furescuePicker && window.__furescuePicker.setPoint(${value.latitude}, ${value.longitude})`,
    );
  }, [ready, value]);

  useEffect(() => {
    if (!ready) return;
    send(
      `window.__furescuePicker && window.__furescuePicker.setOffline(${!online})`,
    );
  }, [ready, online]);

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
    <style>${LEAFLET_CSS}</style>
    <style>
      html, body, #map { height: 100%; margin: 0; background: #eef6ef; }
      .leaflet-container { font-family: -apple-system, system-ui, sans-serif; }
      #offline {
        position: absolute;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1000;
        display: none;
        background: rgba(20, 38, 28, 0.82);
        color: #fff;
        font-size: 11px;
        padding: 5px 10px;
        border-radius: 999px;
        white-space: nowrap;
      }
      #offline.on { display: block; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <div id="offline" role="status">Offline &middot; saved map</div>
    <script>${LEAFLET_JS}</script>
    <script>
      (function () {
        var map;
        var marker = null;

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function setOffline(offline) {
          var note = document.getElementById("offline");
          if (note) note.classList.toggle("on", !!offline);
        }

        var pinIcon = L.divIcon({
          className: "",
          html:
            '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#c2552f;border:3px solid #fff;box-shadow:0 0 0 3px rgba(194,85,47,0.24),0 4px 10px rgba(6,32,20,0.4)"></span>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        function pickAt(latlng) {
          if (!marker) {
            marker = L.marker(latlng, { draggable: true, icon: pinIcon }).addTo(map);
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

          map = L.map("map", { zoomControl: true }).setView([6.9577, 126.2071], 13);
          map.createPane("offlineBasemap").style.zIndex = 150;
          ${JSON.stringify(OFFLINE_BASEMAPS)}.forEach(function (entry) {
            L.imageOverlay(entry.url, entry.bounds, {
              attribution: "Esri",
              interactive: false,
              pane: "offlineBasemap",
            }).addTo(map);
          });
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

          window.__furescuePicker = { setPoint: pickAt, setOffline: setOffline };
          post({ type: "ready" });
        }

        init();
      })();
    </script>
  </body>
</html>`;
