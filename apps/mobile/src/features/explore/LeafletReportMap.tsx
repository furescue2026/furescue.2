import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import type { WebViewMessageEvent } from "react-native-webview";

import { REPORT_STATUS_META, type ReportMapMarker } from "@/domain/report-map";

export type MapMode = "pins" | "heatmap";

export interface LeafletReportMapHandle {
  /** Fit every currently rendered marker into view. */
  fitAll: () => void;
  /** Move the camera to a coordinate (used by "show my location"). */
  flyTo: (latitude: number, longitude: number) => void;
  /** Drop/update the user's own location dot and move the camera to it. */
  showUserLocation: (latitude: number, longitude: number) => void;
}

interface LeafletReportMapProps {
  markers: ReportMapMarker[];
  selectedId: string | null;
  mode: MapMode;
  onSelect: (id: string) => void;
  onReady?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Leaflet inside a WebView. Keeps the explore map fully keyless so Android
 * release builds never mount the Google Maps SDK (which crashes without an
 * API key). Data is pushed in through `injectJavaScript`.
 */
export const LeafletReportMap = forwardRef<
  LeafletReportMapHandle,
  LeafletReportMapProps
>(function LeafletReportMap(
  { markers, selectedId, mode, onSelect, onReady, style },
  ref,
) {
  const webRef = useRef<WebView<{}>>(null);
  const [ready, setReady] = useState(false);
  const lastSignature = useRef("");

  const send = (script: string) => {
    webRef.current?.injectJavaScript(`${script}; true;`);
  };

  useImperativeHandle(ref, () => ({
    fitAll: () => send("window.__furescue && window.__furescue.fitAll()"),
    flyTo: (latitude, longitude) =>
      send(
        `window.__furescue && window.__furescue.flyTo(${latitude}, ${longitude})`,
      ),
    showUserLocation: (latitude, longitude) =>
      send(
        `window.__furescue && window.__furescue.showUserLocation(${latitude}, ${longitude})`,
      ),
  }));

  useEffect(() => {
    if (!ready) return;

    const signature = markers
      .map((marker) => `${marker.id}:${marker.latitude}:${marker.longitude}`)
      .join("|");
    const fit = signature !== lastSignature.current;
    lastSignature.current = signature;

    const payload = {
      mode,
      selectedId,
      fit,
      markers: markers.map((marker) => ({
        id: marker.id,
        lat: marker.latitude,
        lng: marker.longitude,
        color: REPORT_STATUS_META[marker.reportStatus]?.pin ?? "#5f7a6b",
      })),
    };

    send(`window.__furescue && window.__furescue.setData(${JSON.stringify(payload)})`);
  }, [ready, markers, selectedId, mode]);

  const handleMessage = (event: WebViewMessageEvent) => {
    let message: { type?: string; id?: string };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    if (message.type === "ready") {
      setReady(true);
      onReady?.();
      return;
    }

    if (message.type === "select" && message.id) {
      onSelect(message.id);
    }
  };

  return (
    <WebView
      ref={webRef}
      originWhitelist={["*"]}
      source={{ html: MAP_HTML }}
      style={style}
      onMessage={handleMessage}
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      bounces={false}
      setSupportMultipleWindows={false}
    />
  );
});

const MAP_HTML = `<!DOCTYPE html>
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
        var layer;
        var userLayer;
        var userDot = null;
        var last = null;

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function fitAll() {
          if (!last || !last.markers.length) return;
          var bounds = L.latLngBounds(
            last.markers.map(function (marker) {
              return [marker.lat, marker.lng];
            }),
          );
          map.fitBounds(bounds, {
            paddingTopLeft: [56, 90],
            paddingBottomRight: [56, 210],
            maxZoom: 16,
          });
        }

        function flyTo(latitude, longitude) {
          map.flyTo([latitude, longitude], 15, { duration: 0.45 });
        }

        function showUserLocation(latitude, longitude) {
          if (!userDot) {
            userDot = L.circleMarker([latitude, longitude], {
              radius: 7,
              color: "#ffffff",
              weight: 3,
              fillColor: "#2F6BFF",
              fillOpacity: 1,
            }).addTo(userLayer);
          } else {
            userDot.setLatLng([latitude, longitude]);
          }
          map.flyTo([latitude, longitude], 16, { duration: 0.45 });
        }

        function addPin(marker, selected) {
          var pin = L.circleMarker([marker.lat, marker.lng], {
            radius: selected ? 11 : 7,
            color: "#ffffff",
            weight: selected ? 3 : 2.5,
            fillColor: marker.color,
            fillOpacity: 1,
          });
          pin.on("click", function () {
            post({ type: "select", id: marker.id });
          });
          pin.addTo(layer);
        }

        function addHeat(marker) {
          [[637, 0.1], [375, 0.22], [206, 0.48]].forEach(function (ring) {
            L.circle([marker.lat, marker.lng], {
              radius: ring[0],
              stroke: false,
              fillColor: marker.color,
              fillOpacity: ring[1],
              interactive: false,
            }).addTo(layer);
          });
        }

        function setData(data) {
          last = data;
          layer.clearLayers();

          if (data.mode === "heatmap") {
            data.markers.forEach(addHeat);
          } else {
            data.markers.forEach(function (marker) {
              addPin(marker, marker.id === data.selectedId);
            });
          }

          if (data.fit) fitAll();
        }

        function init() {
          if (!window.L) {
            setTimeout(init, 100);
            return;
          }

          map = L.map("map", { zoomControl: false }).setView(
            [7.0731, 125.6128],
            12,
          );
          L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
            { maxZoom: 19, attribution: "Esri" },
          ).addTo(map);
          layer = L.layerGroup().addTo(map);
          userLayer = L.layerGroup().addTo(map);

          window.__furescue = {
            setData: setData,
            fitAll: fitAll,
            flyTo: flyTo,
            showUserLocation: showUserLocation,
          };
          post({ type: "ready" });
        }

        init();
      })();
    </script>
  </body>
</html>`;
