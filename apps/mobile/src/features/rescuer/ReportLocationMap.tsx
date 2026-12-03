import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CloseIcon, ExpandIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";
import { MapControls } from "@/features/explore/MapControls";
import {
  LeafletReportMap,
  type LeafletReportMapHandle,
} from "@/features/explore/LeafletReportMap";

const REGION_PADDING = { top: 34, right: 34, bottom: 34, left: 34 };
const PREVIEW_ZOOM = 16;

interface ReportLocationMapProps {
  latitude: number;
  longitude: number;
  label: string;
  detail?: string;
  pinColor?: string;
  /** Keep the pin tooltip open instead of showing it only on tap. */
  permanentLabel?: boolean;
  /** Let the inline preview pan/zoom; otherwise tapping opens fullscreen. */
  interactivePreview?: boolean;
}

/**
 * Report pin preview with a fullscreen, fully interactive map. Uses the same
 * keyless Leaflet/Esri map as the Explore screen, so release builds never mount
 * the Google Maps SDK and every map surface looks identical.
 */
export function ReportLocationMap({
  latitude,
  longitude,
  label,
  detail,
  pinColor = Brand.clay,
  permanentLabel = false,
  interactivePreview = false,
}: ReportLocationMapProps) {
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const previewRef = useRef<LeafletReportMapHandle | null>(null);
  const fullMapRef = useRef<LeafletReportMapHandle | null>(null);

  const markers = useMemo(
    () => [
      {
        id: "report",
        latitude,
        longitude,
        color: pinColor,
        label,
        permanentLabel,
      },
    ],
    [latitude, longitude, label, pinColor, permanentLabel],
  );

  useEffect(() => {
    if (!ready || !userLocation) return;
    fullMapRef.current?.showUserLocation(
      userLocation.latitude,
      userLocation.longitude,
    );
  }, [ready, userLocation]);

  const handleFullscreenReady = () => {
    setReady(true);
    if (userLocation) {
      fullMapRef.current?.showUserLocation(
        userLocation.latitude,
        userLocation.longitude,
      );
    }
  };

  const locateMe = async () => {
    if (locating) return;
    setLocating(true);
    setLocationError(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocationError(
          "Location access is off. Enable it to see your position.",
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const next = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setUserLocation(next);
      previewRef.current?.showUserLocation(next.latitude, next.longitude);
    } catch {
      setLocationError("Couldn't get your location. Try again.");
    } finally {
      setLocating(false);
    }
  };

  const coordinates = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

  return (
    <>
      <View style={styles.wrap}>
        <View
          pointerEvents={interactivePreview ? "auto" : "none"}
          style={styles.preview}
        >
          <LeafletReportMap
            ref={previewRef}
            markers={markers}
            mode="pins"
            fitPadding={REGION_PADDING}
            maxFitZoom={PREVIEW_ZOOM}
            style={StyleSheet.absoluteFill}
          />
        </View>

        {!interactivePreview ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open map fullscreen"
              onPress={() => setExpanded(true)}
              style={StyleSheet.absoluteFill}
            />

            <View pointerEvents="none" style={styles.labelPill}>
              <Text style={styles.labelText}>Report pin</Text>
            </View>
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Expand map"
          onPress={() => setExpanded(true)}
          style={({ pressed }) => [
            styles.expandButton,
            pressed && styles.pressed,
          ]}
        >
          <ExpandIcon size={15} color={Brand.ink} />
        </Pressable>

        {interactivePreview ? (
          <MapControls
            onZoomIn={() => previewRef.current?.zoomIn()}
            onZoomOut={() => previewRef.current?.zoomOut()}
            onLocate={() => void locateMe()}
            locating={locating}
            style={styles.previewControls}
          />
        ) : null}

        <View pointerEvents="none" style={styles.attribution}>
          <Text style={styles.attributionText}>Esri</Text>
        </View>
      </View>

      <Modal
        visible={expanded}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setExpanded(false)}
      >
        <SafeAreaView style={styles.full} edges={["top", "bottom"]}>
          <View style={styles.fullHeader}>
            <View style={styles.fullHeaderText}>
              <Text style={styles.fullEyebrow}>Report location</Text>
              <Text style={styles.fullTitle} numberOfLines={1}>
                {label}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close map"
              onPress={() => setExpanded(false)}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <CloseIcon size={18} color={Brand.ink} />
            </Pressable>
          </View>

          <View style={styles.fullMapWrap}>
            <LeafletReportMap
              ref={fullMapRef}
              markers={markers}
              mode="pins"
              fitPadding={REGION_PADDING}
              maxFitZoom={PREVIEW_ZOOM}
              onReady={handleFullscreenReady}
              style={StyleSheet.absoluteFill}
            />

            <MapControls
              onZoomIn={() => fullMapRef.current?.zoomIn()}
              onZoomOut={() => fullMapRef.current?.zoomOut()}
              onLocate={() => void locateMe()}
              locating={locating}
              style={styles.fullControls}
            />

            <View pointerEvents="none" style={styles.attribution}>
              <Text style={styles.attributionText}>Esri</Text>
            </View>
          </View>

          <View style={styles.fullFooter}>
            <Text style={styles.fullCoords}>{coordinates}</Text>
            {detail ? (
              <Text style={styles.fullDetail} numberOfLines={2}>
                {detail}
              </Text>
            ) : null}
            {locationError ? (
              <Text style={styles.locationError}>{locationError}</Text>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 180,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.sand,
  },
  preview: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
  labelPill: {
    position: "absolute",
    top: 10,
    left: 10,
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  labelText: {
    fontFamily: FontFamily.semibold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Brand.ink70,
  },
  expandButton: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: "rgba(16,36,26,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  previewControls: {
    position: "absolute",
    top: 49,
    right: 9,
  },
  fullControls: {
    position: "absolute",
    right: 16,
    bottom: 18,
  },
  attribution: {
    position: "absolute",
    bottom: 4,
    left: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.75)",
  },
  attributionText: {
    fontFamily: FontFamily.medium,
    fontSize: 8,
    color: Brand.ink55,
  },
  full: {
    flex: 1,
    backgroundColor: Brand.paper2,
  },
  fullHeader: {
    height: 62,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  fullHeaderText: {
    flex: 1,
    gap: 1,
  },
  fullEyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  fullTitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 17,
    letterSpacing: -0.2,
    color: Brand.ink,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Brand.paper,
    borderWidth: 1,
    borderColor: Brand.line,
    alignItems: "center",
    justifyContent: "center",
  },
  fullMapWrap: {
    flex: 1,
    overflow: "hidden",
  },
  fullFooter: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: Brand.paper2,
    gap: 3,
  },
  fullCoords: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    letterSpacing: 0.4,
    color: Brand.ink55,
  },
  fullDetail: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.ink70,
  },
  locationError: {
    marginTop: 4,
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: "#B4462F",
  },
});
