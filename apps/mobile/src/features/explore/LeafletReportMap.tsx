import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import type { WebViewMessageEvent } from "react-native-webview";

import { buildReportDensity } from "@/domain/report-map";

export type MapMode = "pins" | "heatmap";

export interface MapMarkerInput {
  id: string;
  latitude: number;
  longitude: number;
  /** Pin colour (pins mode only). Heat is always density-coloured. */
  color?: string;
  /** Optional tooltip text, e.g. a report code. */
  label?: string;
}

export interface LeafletReportMapHandle {
  /** Fit every currently rendered marker into view. */
  fitAll: () => void;
  /** Move the camera to a coordinate (used by "show my location"). */
  flyTo: (latitude: number, longitude: number) => void;
  /** Drop/update the user's own location dot and move the camera to it. */
  showUserLocation: (latitude: number, longitude: number) => void;
}

interface FitPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const DEFAULT_FIT_PADDING: FitPadding = {
  top: 90,
  right: 56,
  bottom: 210,
  left: 56,
};

interface LeafletReportMapProps {
  markers: MapMarkerInput[];
  selectedId?: string | null;
  mode: MapMode;
  onSelect?: (id: string) => void;
  onReady?: () => void;
  /** Asymmetric padding for overlaid chrome; keep symmetric for small previews. */
  fitPadding?: FitPadding;
  /** Max zoom applied when fitting markers. */
  maxFitZoom?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Leaflet inside a WebView. Keeps every mobile map fully keyless so Android
 * release builds never mount the Google Maps SDK (which crashes without an
 * API key). Data is pushed in through `injectJavaScript`.
 */
export const LeafletReportMap = forwardRef<
  LeafletReportMapHandle,
  LeafletReportMapProps
>(function LeafletReportMap(
  {
    markers,
    selectedId = null,
    mode,
    onSelect,
    onReady,
    fitPadding = DEFAULT_FIT_PADDING,
    maxFitZoom = 16,
    style,
  },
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
      padding: fitPadding,
      maxFitZoom,
      markers: markers.map((marker) => ({
        id: marker.id,
        lat: marker.latitude,
        lng: marker.longitude,
        color: marker.color ?? "#5f7a6b",
        label: marker.label ?? "",
      })),
      cells: mode === "heatmap" ? buildReportDensity(markers) : [],
    };

    send(`window.__furescue && window.__furescue.setData(${JSON.stringify(payload)})`);
  }, [ready, markers, selectedId, mode, fitPadding, maxFitZoom]);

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
      onSelect?.(message.id);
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

/** Density heatlook: indigo → blue → green → lime → yellow → red. */
const MAP_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body, #map { height: 100%; margin: 0; background: #eef6ef; }
      .leaflet-container { font-family: -apple-system, system-ui, sans-serif; }
      .leaflet-tooltip { font-size: 11px; border: 0; border-radius: 8px; padding: 4px 8px; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js"></script>
    <script>
      (function () {
        var map;
        var layer;
        var userLayer;
        var userDot = null;
        var last = null;
        var heatLayer = null;
        var heatFrame = null;
        var heatStart = 0;

        var HEAT_GRADIENT = {
          0.0: "rgba(91,75,196,0.35)",
          0.22: "rgba(45,127,211,0.6)",
          0.42: "rgba(63,191,127,0.8)",
          0.58: "rgba(201,224,74,0.9)",
          0.76: "rgba(245,197,66,0.95)",
          1.0: "rgba(226,61,43,1)",
        };

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function fitAll() {
          if (!last || !last.markers.length) return;
          var padding = last.padding || {
            top: 90,
            right: 56,
            bottom: 210,
            left: 56,
          };
          var bounds = L.latLngBounds(
            last.markers.map(function (marker) {
              return [marker.lat, marker.lng];
            }),
          );
          map.fitBounds(bounds, {
            paddingTopLeft: [padding.left, padding.top],
            paddingBottomRight: [padding.right, padding.bottom],
            maxZoom: last.maxFitZoom || 16,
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
          if (marker.label) {
            pin.bindTooltip(marker.label, { direction: "top", offset: [0, -8] });
          }
          pin.on("click", function () {
            post({ type: "select", id: marker.id });
          });
          pin.addTo(layer);
        }

        function stopHeat() {
          if (heatFrame) {
            cancelAnimationFrame(heatFrame);
            heatFrame = null;
          }
          heatLayer = null;
        }

        /** Slow breathing so the heat reads as a living surface, not a sticker. */
        function breatheHeat() {
          heatStart = performance.now();

          function tick(timestamp) {
            if (!heatLayer || !heatLayer._canvas) {
              heatFrame = null;
              return;
            }
            var seconds = (timestamp - heatStart) / 1000;
            heatLayer._canvas.style.opacity = (
              0.86 +
              0.12 * Math.sin(seconds * 1.5)
            ).toFixed(3);
            heatFrame = requestAnimationFrame(tick);
          }

          heatFrame = requestAnimationFrame(tick);
        }

        function renderHeat(cells) {
          stopHeat();
          layer.clearLayers();
          if (!cells.length) return;

          var busiest = 1;
          cells.forEach(function (cell) {
            busiest = Math.max(busiest, cell.count);
          });

          if (window.L && L.heatLayer) {
            var points = cells.map(function (cell) {
              return [cell.latitude, cell.longitude, cell.count / busiest];
            });

            heatLayer = L.heatLayer(points, {
              radius: 30,
              blur: 22,
              max: 1,
              maxZoom: 17,
              minOpacity: 0.25,
              gradient: HEAT_GRADIENT,
            }).addTo(layer);

            breatheHeat();
            return;
          }

          // Fallback if the heat plugin cannot load: stacked soft rings.
          cells.forEach(function (cell) {
            var weight = cell.count / busiest;
            [[0.3, 1.05], [0.55, 0.78], [0.8, 0.55], [1, 0.36]].forEach(
              function (stop) {
                L.circle([cell.latitude, cell.longitude], {
                  radius: 220 + 260 * weight * stop[1],
                  stroke: false,
                  fillColor: stop[0] <= 0.35 ? "#3f7fd3" : stop[0] <= 0.65 ? "#5cc383" : "#f2c53d",
                  fillOpacity: 0.12 * weight,
                  interactive: false,
                }).addTo(layer);
              },
            );
          });
        }

        function setData(data) {
          last = data;
          stopHeat();
          layer.clearLayers();

          if (data.mode === "heatmap") {
            renderHeat(data.cells || []);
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
