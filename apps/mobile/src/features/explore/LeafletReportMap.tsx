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

/** Density ramp: calm moss → amber → clay. Heat means volume, never severity. */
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
    <script>
      (function () {
        var map;
        var layer;
        var userLayer;
        var userDot = null;
        var last = null;
        var heatCells = [];
        var heatStart = 0;
        var heatFrame = null;
        var heatPeriod = 2800;

        var RAMP = [
          { at: 0.0, rgb: [124, 179, 136] },
          { at: 0.45, rgb: [231, 184, 96] },
          { at: 0.8, rgb: [214, 112, 66] },
          { at: 1.0, rgb: [196, 64, 48] },
        ];

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function heatColor(intensity) {
          var t = Math.max(0, Math.min(1, intensity));
          for (var i = 1; i < RAMP.length; i += 1) {
            if (t <= RAMP[i].at) {
              var prev = RAMP[i - 1];
              var next = RAMP[i];
              var span = next.at - prev.at || 1;
              var local = (t - prev.at) / span;
              return (
                "rgb(" +
                Math.round(prev.rgb[0] + (next.rgb[0] - prev.rgb[0]) * local) +
                "," +
                Math.round(prev.rgb[1] + (next.rgb[1] - prev.rgb[1]) * local) +
                "," +
                Math.round(prev.rgb[2] + (next.rgb[2] - prev.rgb[2]) * local) +
                ")"
              );
            }
          }
          return "rgb(196,64,48)";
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
          heatCells = [];
        }

        function tickHeat(timestamp) {
          if (!heatCells.length) {
            heatFrame = null;
            return;
          }

          var elapsed = (timestamp - heatStart) / heatPeriod;

          heatCells.forEach(function (cell) {
            var phase = (elapsed + cell.offset) % 1;
            cell.rings.forEach(function (ring, index) {
              var local = (phase + index * 0.5) % 1;
              var spread = 0.55 + local * 1.9;
              ring.setRadius(cell.baseRadius * spread);
              ring.setStyle({
                fillOpacity: 0.34 * cell.intensity * (1 - local),
              });
            });
          });

          heatFrame = requestAnimationFrame(tickHeat);
        }

        function renderHeat(cells) {
          stopHeat();
          layer.clearLayers();

          heatCells = cells.map(function (cell, index) {
            var color = heatColor(cell.intensity);
            var baseRadius = 90 + cell.intensity * 230;

            L.circle([cell.latitude, cell.longitude], {
              radius: baseRadius,
              stroke: false,
              fillColor: color,
              fillOpacity: 0.16 + cell.intensity * 0.44,
              interactive: false,
            }).addTo(layer);

            var rings = [0, 1].map(function () {
              return L.circle([cell.latitude, cell.longitude], {
                radius: baseRadius * 0.6,
                stroke: false,
                fillColor: color,
                fillOpacity: 0,
                interactive: false,
              }).addTo(layer);
            });

            return {
              intensity: cell.intensity,
              baseRadius: baseRadius,
              rings: rings,
              offset: (index % 5) / 5,
            };
          });

          if (!heatCells.length) return;
          heatStart = performance.now();
          heatFrame = requestAnimationFrame(tickHeat);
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
