import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import type { WebViewMessageEvent } from "react-native-webview";

import { useNetworkStatus } from "@/features/reports/useNetworkStatus";

import { LEAFLET_CSS, LEAFLET_JS } from "./leaflet-assets";
import { OFFLINE_BASEMAPS } from "./offline-basemap";

export type MapMode = "pins" | "heatmap";

export interface MapMarkerInput {
  id: string;
  latitude: number;
  longitude: number;
  /** Pin colour (pins mode only). Heat is always density-coloured. */
  color?: string;
  /** Optional tooltip text, e.g. a report code. */
  label?: string;
  /** Keep the tooltip open instead of showing it only on tap. */
  permanentLabel?: boolean;
  /** Let the user drag the pin (or tap the map) to move it. */
  draggable?: boolean;
}

export interface LeafletReportMapHandle {
  /** Fit every currently rendered marker into view. */
  fitAll: () => void;
  /** Move the camera to a coordinate (used by "show my location"). */
  flyTo: (latitude: number, longitude: number) => void;
  /** Drop/update the user's own location dot and move the camera to it. */
  showUserLocation: (latitude: number, longitude: number) => void;
  /** Zoom the map in one step. */
  zoomIn: () => void;
  /** Zoom the map out one step. */
  zoomOut: () => void;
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
  /** Fired when a draggable pin is dragged or the map is tapped to move it. */
  onMarkerMove?: (id: string, latitude: number, longitude: number) => void;
  onReady?: () => void;
  /** Asymmetric padding for overlaid chrome; keep symmetric for small previews. */
  fitPadding?: FitPadding;
  /** Max zoom applied when fitting markers. */
  maxFitZoom?: number;
  /** Show Leaflet's built-in +/- zoom buttons (useful for small previews). */
  zoomControls?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Leaflet inside a WebView. Keeps every mobile map fully keyless so Android
 * release builds never mount the Google Maps SDK (which crashes without an
 * API key). Data is pushed in through `injectJavaScript`.
 *
 * The pin icons and heat canvas mirror the web admin report map
 * (`apps/web/src/components/admin/rescues/rescues-map.tsx`) so both platforms
 * render the same dots, glow, density ramp, and travelling wave.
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
    onMarkerMove,
    onReady,
    fitPadding = DEFAULT_FIT_PADDING,
    maxFitZoom = 16,
    zoomControls = false,
    style,
  },
  ref,
) {
  const webRef = useRef<WebView<{}>>(null);
  const [ready, setReady] = useState(false);
  const lastSignature = useRef("");
  const lastIds = useRef("");
  const { online } = useNetworkStatus();
  // Building the HTML embeds the bundled basemap, so keep it stable across
  // renders instead of rebuilding half a megabyte of data URIs.
  const html = useMemo(() => MAP_HTML(zoomControls), [zoomControls]);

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
    zoomIn: () => send("window.__furescue && window.__furescue.zoomIn()"),
    zoomOut: () => send("window.__furescue && window.__furescue.zoomOut()"),
  }));

  useEffect(() => {
    if (!ready) return;

    const signature = markers
      .map((marker) => `${marker.id}:${marker.latitude}:${marker.longitude}`)
      .join("|");
    const idsSignature = markers.map((marker) => marker.id).join("|");
    const hasDraggable = markers.some((marker) => marker.draggable);
    // A dragged pin updates its coordinates every drop; only refit when a new
    // pin appears so the camera never jumps while the user is adjusting it.
    const fit =
      idsSignature !== lastIds.current ||
      (!hasDraggable && signature !== lastSignature.current);
    lastSignature.current = signature;
    lastIds.current = idsSignature;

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
        permanentLabel: marker.permanentLabel ?? false,
        draggable: marker.draggable ?? false,
      })),
    };

    send(`window.__furescue && window.__furescue.setData(${JSON.stringify(payload)})`);
  }, [ready, markers, selectedId, mode, fitPadding, maxFitZoom]);

  // Drive the "tiles unavailable" note from the device's real connectivity,
  // not per-tile errors, so an aborted/out-of-coverage tile doesn't leave a
  // false "offline" label while the map is actually online.
  useEffect(() => {
    if (!ready) return;
    webRef.current?.injectJavaScript(
      `window.__furescue && window.__furescue.setOffline(${!online}); true;`,
    );
  }, [ready, online]);

  const handleMessage = (event: WebViewMessageEvent) => {
    let message: {
      type?: string;
      id?: string;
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
      onReady?.();
      return;
    }

    if (message.type === "select" && message.id) {
      onSelect?.(message.id);
    }

    if (
      message.type === "move" &&
      message.id &&
      typeof message.latitude === "number" &&
      typeof message.longitude === "number"
    ) {
      onMarkerMove?.(message.id, message.latitude, message.longitude);
    }
  };

  return (
    <WebView
      ref={webRef}
      originWhitelist={["*"]}
      source={{ html }}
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
const MAP_HTML = (zoomControls: boolean) => `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <style>${LEAFLET_CSS}</style>
    <style>
      html, body { height: 100%; margin: 0; background: #eef6ef; overflow: hidden; }
      #map { position: absolute; inset: 0; }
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
      #heat {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 450;
        pointer-events: none;
        opacity: 0;
        transition: opacity 300ms ease;
      }
      #heat.on { opacity: 1; }
      .leaflet-container { font-family: -apple-system, system-ui, sans-serif; background: #eef6ef; }
      .leaflet-tooltip { font-size: 11px; border: 0; border-radius: 8px; padding: 4px 8px; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <canvas id="heat"></canvas>
    <div id="offline" role="status">Offline &middot; saved map</div>
    <script>${LEAFLET_JS}</script>
    <script>
      (function () {
        var map;
        var layer;
        var userLayer;
        var userDot = null;
        var pinsById = {};
        var last = null;

        var heatCanvas = document.getElementById("heat");
        var heatCtx = heatCanvas.getContext("2d");
        var densityCanvas = document.createElement("canvas");
        var colorCanvas = document.createElement("canvas");
        var heatRaf = 0;
        var heatLastDraw = 0;
        var heatPaused = false;
        var heatPoints = [];

        // Same constants as the web admin map.
        var SCALE = 2;
        var HOT = 0.6;
        var BLOB_RADIUS = 32;
        var WAVE_PERIOD_MS = 3800;
        var FRAME_MS = 90;

        // Same density ramp as the web admin map.
        var HEAT_STOPS = [
          { at: 0, color: [91, 75, 196], alpha: 0.35 },
          { at: 0.22, color: [45, 127, 211], alpha: 0.6 },
          { at: 0.42, color: [63, 191, 127], alpha: 0.8 },
          { at: 0.58, color: [201, 224, 74], alpha: 0.9 },
          { at: 0.76, color: [245, 197, 66], alpha: 0.95 },
          { at: 1, color: [226, 61, 43], alpha: 1 },
        ];

        function heatColor(intensity) {
          var value = Math.min(1, Math.max(0, intensity));
          for (var index = 1; index < HEAT_STOPS.length; index += 1) {
            var previous = HEAT_STOPS[index - 1];
            var next = HEAT_STOPS[index];
            if (value <= next.at) {
              var span = next.at - previous.at || 1;
              var mix = (value - previous.at) / span;
              return [
                Math.round(previous.color[0] + (next.color[0] - previous.color[0]) * mix),
                Math.round(previous.color[1] + (next.color[1] - previous.color[1]) * mix),
                Math.round(previous.color[2] + (next.color[2] - previous.color[2]) * mix),
                previous.alpha + (next.alpha - previous.alpha) * mix,
              ];
            }
          }
          var lastStop = HEAT_STOPS[HEAT_STOPS.length - 1];
          return [
            lastStop.color[0],
            lastStop.color[1],
            lastStop.color[2],
            lastStop.alpha,
          ];
        }

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function setOffline(offline) {
          var note = document.getElementById("offline");
          if (note) note.classList.toggle("on", !!offline);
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

        function zoomIn() {
          map.zoomIn();
        }

        function zoomOut() {
          map.zoomOut();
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

        /** Web-parity pin: status dot with a white ring and soft glow. */
        function addPin(marker, selected) {
          var size = selected ? 20 : 13;
          var icon = L.divIcon({
            className: "",
            html:
              '<span style="display:block;width:' +
              size +
              "px;height:" +
              size +
              "px;border-radius:9999px;background:" +
              marker.color +
              ";border:2.5px solid #fff;box-shadow:0 0 0 " +
              (selected ? 7 : 3) +
              "px " +
              marker.color +
              (selected ? "3d" : "26") +
              ',0 4px 10px rgba(6,32,20,0.4)"></span>',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
          });

          var pin = L.marker([marker.lat, marker.lng], {
            icon: icon,
            zIndexOffset: selected ? 1000 : 0,
            alt: marker.label || "",
            draggable: !!marker.draggable,
          }).addTo(layer);
          pinsById[marker.id] = pin;

          if (marker.label) {
            pin.bindTooltip(marker.label, {
              direction: "top",
              offset: [0, -10],
              permanent: !!marker.permanentLabel,
            });
          }

          if (marker.draggable) {
            pin.on("dragend", function () {
              var position = pin.getLatLng();
              post({
                type: "move",
                id: marker.id,
                latitude: position.lat,
                longitude: position.lng,
              });
            });
          }

          pin.on("click", function () {
            post({ type: "select", id: marker.id });
          });
        }

        /** Half-resolution additive blobs colourised through the heat ramp. */
        function renderHeat(timestamp) {
          var size = map.getSize();
          if (size.x === 0 || size.y === 0) return;

          var width = Math.max(1, Math.ceil(size.x / SCALE));
          var height = Math.max(1, Math.ceil(size.y / SCALE));

          if (densityCanvas.width !== width || densityCanvas.height !== height) {
            densityCanvas.width = width;
            densityCanvas.height = height;
          }
          var octx = densityCanvas.getContext("2d");
          octx.clearRect(0, 0, width, height);
          octx.globalCompositeOperation = "lighter";

          var radius = BLOB_RADIUS / SCALE;
          var cycles = timestamp / WAVE_PERIOD_MS;

          for (var index = 0; index < heatPoints.length; index += 1) {
            var point = heatPoints[index];
            // Phase by position so the wave rolls across the city.
            var phase = ((point.lat + point.lng) * 6) % 1;
            var wave = Math.sin((cycles - phase) * Math.PI * 2);
            var weight = 0.45 + 0.55 * (0.5 + 0.5 * wave);

            var container = map.latLngToContainerPoint([point.lat, point.lng]);
            var x = container.x / SCALE;
            var y = container.y / SCALE;

            var gradient = octx.createRadialGradient(x, y, 0, x, y, radius);
            gradient.addColorStop(0, "rgba(0,0,0," + (0.34 * weight).toFixed(3) + ")");
            gradient.addColorStop(0.45, "rgba(0,0,0," + (0.16 * weight).toFixed(3) + ")");
            gradient.addColorStop(0.75, "rgba(0,0,0," + (0.05 * weight).toFixed(3) + ")");
            gradient.addColorStop(1, "rgba(0,0,0,0)");
            octx.fillStyle = gradient;
            octx.beginPath();
            octx.arc(x, y, radius, 0, Math.PI * 2);
            octx.fill();
          }

          octx.globalCompositeOperation = "source-over";

          var image = octx.getImageData(0, 0, width, height);
          var data = image.data;
          for (var pixel = 0; pixel < data.length; pixel += 4) {
            var density = data[pixel + 3] / 255;
            if (density <= 0.004) {
              data[pixel + 3] = 0;
              continue;
            }
            var color = heatColor(density / HOT);
            data[pixel] = color[0];
            data[pixel + 1] = color[1];
            data[pixel + 2] = color[2];
            data[pixel + 3] = Math.round(color[3] * 255);
          }

          if (colorCanvas.width !== width || colorCanvas.height !== height) {
            colorCanvas.width = width;
            colorCanvas.height = height;
          }
          var cctx = colorCanvas.getContext("2d");
          cctx.clearRect(0, 0, width, height);
          cctx.putImageData(image, 0, 0);

          if (heatCanvas.width !== size.x || heatCanvas.height !== size.y) {
            heatCanvas.width = size.x;
            heatCanvas.height = size.y;
          }
          heatCtx.clearRect(0, 0, size.x, size.y);
          heatCtx.imageSmoothingEnabled = true;
          heatCtx.imageSmoothingQuality = "high";
          heatCtx.drawImage(colorCanvas, 0, 0, size.x, size.y);
        }

        function drawHeat() {
          renderHeat(performance.now());
        }

        function heatTick(timestamp) {
          heatRaf = requestAnimationFrame(heatTick);
          if (heatPaused || timestamp - heatLastDraw < FRAME_MS) return;
          heatLastDraw = timestamp;
          renderHeat(timestamp);
        }

        function startHeat() {
          cancelAnimationFrame(heatRaf);
          heatCanvas.classList.add("on");
          drawHeat();
          heatRaf = requestAnimationFrame(heatTick);
          map.on("move zoom resize", drawHeat);
        }

        function stopHeat() {
          cancelAnimationFrame(heatRaf);
          heatRaf = 0;
          heatCanvas.classList.remove("on");
          heatCtx.clearRect(0, 0, heatCanvas.width, heatCanvas.height);
          map.off("move zoom resize", drawHeat);
          heatPoints = [];
        }

        function setData(data) {
          last = data;
          pinsById = {};
          layer.clearLayers();

          if (data.mode === "heatmap") {
            heatPoints = data.markers.map(function (marker) {
              return { lat: marker.lat, lng: marker.lng };
            });
            startHeat();
          } else {
            stopHeat();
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

          map = L.map("map", {
            zoomControl: ${zoomControls ? "true" : "false"},
          }).setView(
            [6.9577, 126.2071],
            12,
          );
          // Bundled Mati City imagery paints underneath the live tiles. When
          // offline the tiles simply never arrive and this stays visible, so
          // the map always has real streets.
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
          layer = L.layerGroup().addTo(map);
          userLayer = L.layerGroup().addTo(map);

          // Pause the wave while the camera moves so redraws never fight zoom.
          map.on("movestart zoomstart", function () {
            heatPaused = true;
          });
          map.on("moveend zoomend", function () {
            heatPaused = false;
          });

          // Pins mode: tapping the map moves a draggable pin to that spot.
          // Heat mode has no pins, so a tap selects the nearest case.
          map.on("click", function (event) {
            if (!last) return;
            if (last.mode === "pins") {
              var movable = last.markers.filter(function (marker) {
                return marker.draggable;
              })[0];
              if (!movable) return;
              var pin = pinsById[movable.id];
              if (pin) {
                pin.setLatLng(event.latlng);
              } else {
                movable.lat = event.latlng.lat;
                movable.lng = event.latlng.lng;
              }
              post({
                type: "move",
                id: movable.id,
                latitude: event.latlng.lat,
                longitude: event.latlng.lng,
              });
              return;
            }
            if (last.mode !== "heatmap") return;
            var nearestId = null;
            var nearestDistance = 30;
            for (var index = 0; index < last.markers.length; index += 1) {
              var marker = last.markers[index];
              var point = map.latLngToContainerPoint([marker.lat, marker.lng]);
              var distance = Math.hypot(
                point.x - event.containerPoint.x,
                point.y - event.containerPoint.y,
              );
              if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestId = marker.id;
              }
            }
            if (nearestId) post({ type: "select", id: nearestId });
          });

          window.__furescue = {
            setData: setData,
            setOffline: setOffline,
            fitAll: fitAll,
            flyTo: flyTo,
            showUserLocation: showUserLocation,
            zoomIn: zoomIn,
            zoomOut: zoomOut,
          };
          post({ type: "ready" });
        }

        init();
      })();
    </script>
  </body>
</html>`;
