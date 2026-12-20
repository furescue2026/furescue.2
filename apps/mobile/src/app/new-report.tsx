import type { ErrorBoundaryProps } from "expo-router";
import { useRouter, type Href } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BackButton } from "@/components/back-button";
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  ExpandIcon,
  PawIcon,
  PlayIcon,
} from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";
import { barangayCenter } from "@/domain/barangay-location";
import { breedsForSpecies } from "@/domain/breeds";
import type {
  ReportSpecies,
  ReportType,
  UrgencyLevel,
} from "@/domain/report-submission";
import { MAX_REPORT_PHOTOS, reportMediaTypeFromUrl } from "@/domain/report-submission";
import {
  LeafletReportMap,
  type LeafletReportMapHandle,
} from "@/features/explore/LeafletReportMap";
import { MapControls } from "@/features/explore/MapControls";
import { useReportViewModel } from "@/features/reports/useReportViewModel";

const REPORT_TYPES: Array<{ value: ReportType; label: string }> = [
  { value: "stray", label: "Stray" },
  { value: "injured", label: "Injured" },
  { value: "abandoned", label: "Abandoned" },
];

const SPECIES: Array<{ value: ReportSpecies; label: string }> = [
  { value: "dog", label: "Dog" },
  { value: "cat", label: "Cat" },
  { value: "unknown", label: "Not sure" },
];

const URGENCY: Array<{ value: UrgencyLevel; label: string }> = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

const MAP_FIT_PADDING = { top: 34, right: 34, bottom: 34, left: 34 };

/**
 * Clean-room report screen. Location is captured from the device and shown on
 * the same keyless Leaflet/Esri map as the Explore screen, so residents can see
 * their point without mounting the native Maps SDK.
 */
export default function NewReportScreen({
  embedded = false,
}: {
  /** Rendered as the Report tab instead of a pushed stack screen. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const {
    coordinates,
    setCoordinates,
    locating,
    locationError,
    retryLocation,
    barangays,
    barangaysLoading,
    detectedBarangayId,
    submitting,
    error,
    created,
    saved,
    photos,
    addPhotos,
    removePhoto,
    submit,
    reset,
    online,
  } = useReportViewModel();

  const mapRef = useRef<LeafletReportMapHandle | null>(null);
  const fullMapRef = useRef<LeafletReportMapHandle | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const fieldY = useRef<Record<string, number>>({});

  const [mapExpanded, setMapExpanded] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [reportType, setReportType] = useState<ReportType>("stray");
  const [species, setSpecies] = useState<ReportSpecies>("dog");
  const [breed, setBreed] = useState("");
  const [speciesOpen, setSpeciesOpen] = useState(false);
  const [breedOpen, setBreedOpen] = useState(false);
  const [barangayOpen, setBarangayOpen] = useState(false);
  const [breedQuery, setBreedQuery] = useState("");
  const [urgency, setUrgency] = useState<UrgencyLevel>("medium");
  const [description, setDescription] = useState("");
  const [landmark, setLandmark] = useState("");
  const selectedBarangay = barangays.find(
    (item) => item.id === detectedBarangayId,
  );

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const rememberFieldY =
    (key: string) => (event: LayoutChangeEvent) => {
      fieldY.current[key] = event.nativeEvent.layout.y;
    };

  const revealField = (key: string) => {
    setTimeout(() => {
      const y = fieldY.current[key];
      if (y === undefined) return;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
    }, 250);
  };

  const selectedSpecies = SPECIES.find((item) => item.value === species);
  const breedOptions =
    species === "unknown"
      ? []
      : breedsForSpecies(species === "cat" ? "cat" : "dog");
  const filteredBreeds = breedQuery.trim()
    ? breedOptions.filter((item) =>
        item.toLowerCase().includes(breedQuery.trim().toLowerCase()),
      )
    : breedOptions;

  const canSubmit =
    Boolean(coordinates) &&
    detectedBarangayId != null &&
    (species === "unknown" || breed.trim().length > 0) &&
    description.trim().length >= 10 &&
    !submitting;

  const remainingPhotos = MAX_REPORT_PHOTOS - photos.length;

  const mapMarkers = coordinates
    ? [
        {
          id: "report",
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          color: Brand.clay,
          label: "Report pin",
          permanentLabel: true,
          draggable: true,
        },
      ]
    : [];

  const handlePinMove = (
    id: string,
    latitude: number,
    longitude: number,
  ) => {
    if (id === "report") setCoordinates({ latitude, longitude });
  };

  const selectBarangay = (name: string) => {
    const center = barangayCenter(name);
    if (center) {
      setCoordinates(center);
      mapRef.current?.flyTo(center.latitude, center.longitude);
      fullMapRef.current?.flyTo(center.latitude, center.longitude);
    }
    setBarangayOpen(false);
  };

  const locateMe = async () => {
    if (locating) return;
    const next = await retryLocation();
    if (next) {
      mapRef.current?.showUserLocation(next.latitude, next.longitude);
      fullMapRef.current?.showUserLocation(next.latitude, next.longitude);
    }
  };

  const goBack = () => {
    if (embedded) {
      router.push("/my-reports" as Href);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    await submit({
      reportType,
      species,
      breed: species === "unknown" ? undefined : breed.trim() || undefined,
      urgencyLevel: urgency,
      animalCount: 1,
      description: description.trim(),
      locationLandmark: landmark.trim() || undefined,
      barangayId: detectedBarangayId ?? undefined,
    });
  };

  const handlePickPhotos = async () => {
    if (remainingPhotos <= 0) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      selectionLimit: remainingPhotos,
      quality: 0.8,
    });
    if (result.canceled) return;

    addPhotos(
      result.assets.map((asset) => ({
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
      })),
    );
  };

  const startAnother = () => {
    setReportType("stray");
    setSpecies("dog");
    setBreed("");
    setBreedQuery("");
    setUrgency("medium");
    setDescription("");
    setLandmark("");
    reset();
  };

  if (created || saved) {
    const queued = !created;
    return (
      <View style={styles.root}>
        <SafeAreaView style={styles.flex} edges={["top"]}>
          <View style={styles.success}>
            <View style={styles.successIcon}>
              <CheckIcon size={28} color={Brand.paper} />
            </View>
            <Text style={styles.eyebrow}>
              {queued ? "Report saved" : "Report submitted"}
            </Text>
            <Text style={styles.code}>
              {created ? created.reportCode : "Waiting to sync"}
            </Text>
            <Text style={styles.body}>
              {queued
                ? "You're offline, so we saved this report on your device. It will be sent automatically as soon as your internet comes back — no need to resend it."
                : "The City Vet team will verify your report, then dispatch a rescuer. Keep this reference code in case you need to follow up."}
            </Text>
            <View style={styles.successActions}>
              <Pressable
                accessibilityRole="button"
                onPress={startAnother}
                style={({ pressed }) => [
                  styles.primary,
                  styles.successButton,
                  pressed && styles.pressed,
                ]}
              >
                <PawIcon size={18} color={Brand.paper} />
                <Text style={styles.primaryText}>Report another animal</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={goBack}
                style={({ pressed }) => [
                  styles.secondary,
                  styles.successButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryText}>View my reports</Text>
                <ArrowUpRightIcon size={15} color={Brand.forest} />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.flex} edges={["top"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[
              styles.content,
              embedded && styles.embeddedContent,
              keyboardOpen && styles.keyboardContent,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.head}>
              {embedded ? null : (
                <BackButton onPress={goBack} label="Back to my reports" />
              )}
              <Text style={styles.headLabel}>New report</Text>
            </View>

            <Text style={styles.title}>Report an animal</Text>
            <Text style={styles.intro}>
              Share what you saw and where. Photos and videos help the City Vet
              team respond faster.
            </Text>

            <View style={styles.card}>
              <View style={styles.locationHead}>
                <Text style={styles.cardTitle}>Location</Text>
                <Pressable onPress={retryLocation} style={styles.ghost}>
                  <Text style={styles.ghostText}>Refresh location</Text>
                </Pressable>
              </View>

              <View style={styles.map}>
                <LeafletReportMap
                  ref={mapRef}
                  markers={mapMarkers}
                  mode="pins"
                  onMarkerMove={handlePinMove}
                  fitPadding={MAP_FIT_PADDING}
                  maxFitZoom={16}
                  style={StyleSheet.absoluteFill}
                />

                <MapControls
                  onZoomIn={() => mapRef.current?.zoomIn()}
                  onZoomOut={() => mapRef.current?.zoomOut()}
                  onLocate={() => void locateMe()}
                  locating={locating}
                  style={styles.mapControls}
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open map fullscreen"
                  onPress={() => setMapExpanded(true)}
                  style={({ pressed }) => [
                    styles.mapExpand,
                    pressed && styles.pressed,
                  ]}
                >
                  <ExpandIcon size={15} color={Brand.ink} />
                </Pressable>

                <View pointerEvents="none" style={styles.attribution}>
                  <Text style={styles.attributionText}>Esri</Text>
                </View>
              </View>

              {locating ? (
                <View style={styles.row}>
                  <ActivityIndicator color={Brand.clay} size="small" />
                  <Text style={styles.muted}>Finding your position…</Text>
                </View>
              ) : coordinates ? (
                <Text style={styles.coords}>
                  {coordinates.latitude.toFixed(5)},{" "}
                  {coordinates.longitude.toFixed(5)}
                </Text>
              ) : (
                <Text style={styles.errorText}>
                  {locationError ?? "Location is unavailable."}
                </Text>
              )}
              <Text style={styles.mapHint}>
                Tap the map or drag the pin to adjust the exact spot. The pin
                marks where this report will be sent.
              </Text>
            </View>

            <Text style={styles.label}>Barangay</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select barangay"
              onPress={() => setBarangayOpen(true)}
              style={({ pressed }) => [
                styles.select,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.selectValue,
                  selectedBarangay ? null : styles.selectPlaceholder,
                ]}
              >
                {selectedBarangay
                  ? selectedBarangay.name
                  : locating || barangaysLoading
                    ? "Detecting barangay…"
                    : "Select barangay"}
              </Text>
              <ChevronDownIcon size={16} color={Brand.ink55} />
            </Pressable>
            <Text style={styles.helper}>
              Detected from the pin. Choose a barangay to move the pin to its
              center.
            </Text>

            <Text style={styles.label}>What did you see?</Text>
            <View style={styles.options}>
              {REPORT_TYPES.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  active={reportType === option.value}
                  onPress={() => setReportType(option.value)}
                />
              ))}
            </View>

            <Text style={styles.label}>Species</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select species"
              onPress={() => setSpeciesOpen(true)}
              style={({ pressed }) => [
                styles.select,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.selectValue}>
                {selectedSpecies?.label ?? "Select species"}
              </Text>
              <ChevronDownIcon size={16} color={Brand.ink55} />
            </Pressable>

            {species !== "unknown" ? (
              <>
                <Text style={styles.label}>Breed</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Select breed"
                  onPress={() => setBreedOpen(true)}
                  style={({ pressed }) => [
                    styles.select,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectValue,
                      breed ? null : styles.selectPlaceholder,
                    ]}
                  >
                    {breed || "Select breed"}
                  </Text>
                  <ChevronDownIcon size={16} color={Brand.ink55} />
                </Pressable>
                <Text style={styles.helper}>
                  Required. Choose Unknown breed if you don't know it.
                </Text>
              </>
            ) : null}

            <Text style={styles.label}>Urgency</Text>
            <View style={styles.options}>
              {URGENCY.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  active={urgency === option.value}
                  onPress={() => setUrgency(option.value)}
                />
              ))}
            </View>

            <Text style={styles.label}>What happened?</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              onLayout={rememberFieldY("description")}
              onFocus={() => revealField("description")}
              placeholder="Describe the animal and the situation (at least 10 characters)."
              placeholderTextColor={Brand.ink55}
              multiline
              maxLength={5000}
              style={styles.input}
            />

            <Text style={styles.label}>Photos & videos (optional)</Text>
            <Text style={styles.photoHint}>
              Add up to {MAX_REPORT_PHOTOS} photos or videos so responders know
              what to expect.
            </Text>
            <View style={styles.photoGrid}>
              {photos.map((photo) => {
                const url = photo.uri;
                const isVideo = reportMediaTypeFromUrl(url) === "video";
                return (
                  <View key={url} style={styles.photoTile}>
                    {isVideo ? (
                      <View style={styles.videoTile}>
                        <PlayIcon size={22} color={Brand.paper} />
                      </View>
                    ) : (
                      <Image source={{ uri: url }} style={styles.photoImage} />
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Remove attachment"
                      onPress={() => removePhoto(url)}
                      style={({ pressed }) => [
                        styles.photoRemove,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.photoRemoveGlyph}>×</Text>
                    </Pressable>
                  </View>
                );
              })}

              {remainingPhotos > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add photos or videos"
                  onPress={() => void handlePickPhotos()}
                  style={({ pressed }) => [
                    styles.photoAdd,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.photoAddGlyph}>+</Text>
                  <Text style={styles.photoAddText}>Add</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.helper}>
              {photos.length} of {MAX_REPORT_PHOTOS} attachments
            </Text>

            <Text style={styles.label}>Nearby landmark (optional)</Text>
            <TextInput
              value={landmark}
              onChangeText={setLandmark}
              onLayout={rememberFieldY("landmark")}
              onFocus={() => revealField("landmark")}
              placeholder="e.g. near the barangay hall"
              placeholderTextColor={Brand.ink55}
              style={styles.input}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit }}
              onPress={() => void handleSubmit()}
              disabled={!canSubmit}
              style={({ pressed }) => [
                styles.primary,
                !canSubmit && styles.disabled,
                pressed && canSubmit && styles.pressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={Brand.paper} />
              ) : (
                <>
                  <PawIcon size={18} color={Brand.paper} />
                  <Text style={styles.primaryText}>
                    {online ? "Submit report" : "Save report offline"}
                  </Text>
                </>
              )}
            </Pressable>
            <Text style={styles.footnote}>
              {online
                ? "Reports are verified by the City Vet before dispatch."
                : "Saved reports send themselves automatically once you're online."}
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal
        visible={mapExpanded}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setMapExpanded(false)}
      >
        <SafeAreaView style={styles.fullRoot} edges={["top", "bottom"]}>
          <View style={styles.fullHeader}>
            <View style={styles.fullHeaderText}>
              <Text style={styles.fullEyebrow}>Report location</Text>
              <Text style={styles.fullTitle} numberOfLines={1}>
                {coordinates
                  ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
                  : "Waiting for your location"}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close fullscreen map"
              onPress={() => setMapExpanded(false)}
              style={({ pressed }) => [
                styles.fullClose,
                pressed && styles.pressed,
              ]}
            >
              <CloseIcon size={18} color={Brand.ink} />
            </Pressable>
          </View>

          <View style={styles.fullMapWrap}>
            <LeafletReportMap
              ref={fullMapRef}
              markers={mapMarkers}
              mode="pins"
              onMarkerMove={handlePinMove}
              fitPadding={MAP_FIT_PADDING}
              maxFitZoom={16}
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
            <Text style={styles.fullHint}>
              Tap the map or drag the pin to adjust the exact spot. The pin
              marks where the report will be sent.
            </Text>
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={barangayOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setBarangayOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.backdrop}
            onPress={() => setBarangayOpen(false)}
            accessibilityLabel="Close barangay picker"
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select barangay</Text>
              <Pressable
                onPress={() => setBarangayOpen(false)}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.sheetDone}>Done</Text>
              </Pressable>
            </View>
            <FlatList
              data={barangays}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              style={styles.sheetList}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  {barangaysLoading
                    ? "Loading barangays…"
                    : "No barangays available."}
                </Text>
              }
              renderItem={({ item }) => {
                const selected = detectedBarangayId === item.id;
                return (
                  <Pressable
                    onPress={() => selectBarangay(item.name)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <Text style={styles.optionText}>{item.name}</Text>
                    {selected ? (
                      <CheckIcon size={16} color={Brand.clay} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={speciesOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSpeciesOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.backdrop}
            onPress={() => setSpeciesOpen(false)}
            accessibilityLabel="Close species picker"
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select species</Text>
              <Pressable
                onPress={() => setSpeciesOpen(false)}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.sheetDone}>Done</Text>
              </Pressable>
            </View>
            {SPECIES.map((option) => {
              const selected = species === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    if (option.value !== species) {
                      setSpecies(option.value);
                      setBreed("");
                      setBreedQuery("");
                    }
                    setSpeciesOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    pressed && styles.optionPressed,
                  ]}
                >
                  <Text style={styles.optionText}>{option.label}</Text>
                  {selected ? <CheckIcon size={16} color={Brand.clay} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal
        visible={breedOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setBreedOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.backdrop}
            onPress={() => setBreedOpen(false)}
            accessibilityLabel="Close breed picker"
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select breed</Text>
              <Pressable
                onPress={() => setBreedOpen(false)}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.sheetDone}>Done</Text>
              </Pressable>
            </View>
            <TextInput
              value={breedQuery}
              onChangeText={setBreedQuery}
              placeholder="Search breed"
              placeholderTextColor={Brand.ink55}
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={Brand.clay}
              style={styles.search}
            />
            <FlatList
              data={filteredBreeds}
              keyExtractor={(item) => item}
              keyboardShouldPersistTaps="handled"
              style={styles.sheetList}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  No breed matches that name.
                </Text>
              }
              renderItem={({ item }) => {
                const selected = breed === item;
                return (
                  <Pressable
                    onPress={() => {
                      setBreed(item);
                      setBreedOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <Text style={styles.optionText}>{item}</Text>
                    {selected ? (
                      <CheckIcon size={16} color={Brand.clay} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Keeps a render error inside this screen instead of taking down the app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.errorRoot}>
      <Text style={styles.errorTitle}>The report form ran into a problem</Text>
      <Text style={styles.body}>
        {error.message || "Something went wrong while opening the form."}
      </Text>
      <Pressable onPress={retry} style={styles.primary}>
        <Text style={styles.primaryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.paper2 },
  flex: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 40,
    gap: 10,
  },
  embeddedContent: {
    // Leave room for the floating tab bar so the submit button stays reachable.
    paddingBottom: 124,
  },
  keyboardContent: {
    // Extra scroll room so the focused field can sit above the keyboard.
    paddingBottom: 320,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 2,
  },
  headLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Brand.clay,
  },
  title: {
    marginTop: 8,
    fontFamily: FontFamily.display,
    fontSize: 34,
    letterSpacing: -1,
    color: Brand.ink,
  },
  intro: {
    marginTop: -2,
    marginBottom: 4,
    fontFamily: FontFamily.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: Brand.ink70,
  },
  card: {
    gap: 10,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    shadowColor: "#1E2A22",
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  locationHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  cardTitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 15,
    color: Brand.ink,
  },
  map: {
    height: 220,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: Brand.sand,
  },
  mapControls: {
    position: "absolute",
    top: 10,
    right: 10,
  },
  mapExpand: {
    position: "absolute",
    top: 10,
    left: 10,
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: "rgba(16,36,26,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  fullRoot: { flex: 1, backgroundColor: Brand.paper2 },
  fullHeader: {
    height: 62,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  fullHeaderText: { flex: 1, gap: 1 },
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
  fullClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Brand.paper,
    borderWidth: 1,
    borderColor: Brand.line,
    alignItems: "center",
    justifyContent: "center",
  },
  fullMapWrap: { flex: 1, overflow: "hidden" },
  fullControls: { position: "absolute", right: 16, bottom: 18 },
  fullFooter: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: Brand.paper2,
  },
  fullHint: {
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.ink70,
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
  mapHint: {
    fontFamily: FontFamily.sans,
    fontSize: 11,
    lineHeight: 15,
    color: Brand.ink55,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  muted: { fontFamily: FontFamily.sans, fontSize: 13, color: Brand.ink55 },
  coords: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Brand.forest,
  },
  label: {
    marginTop: 14,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  chipActive: { backgroundColor: Brand.forest, borderColor: Brand.forest },
  chipText: { fontFamily: FontFamily.medium, fontSize: 13, color: Brand.ink70 },
  chipTextActive: { color: Brand.paper },
  select: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  selectValue: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  selectPlaceholder: { color: Brand.ink55 },
  input: {
    minHeight: 56,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 21,
    color: Brand.ink,
    textAlignVertical: "top",
  },
  helper: {
    marginTop: 6,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  photoHint: {
    marginTop: -4,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.ink70,
  },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  photoTile: {
    width: 84,
    height: 84,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
  },
  photoImage: { width: "100%", height: "100%" },
  videoTile: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16,36,26,0.82)",
  },
  photoRemove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20,24,21,0.72)",
  },
  photoRemoveGlyph: {
    marginTop: -1,
    fontFamily: FontFamily.medium,
    fontSize: 16,
    lineHeight: 18,
    color: Brand.paper,
  },
  photoAdd: {
    width: 84,
    height: 84,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Brand.lineStrong,
    backgroundColor: Brand.paper2,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  photoAddGlyph: {
    fontFamily: FontFamily.medium,
    fontSize: 22,
    lineHeight: 24,
    color: Brand.clay,
  },
  photoAddText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Brand.ink70,
  },
  ghost: { alignSelf: "flex-start", paddingVertical: 4 },
  ghostText: { fontFamily: FontFamily.medium, fontSize: 13, color: Brand.forest },
  primary: {
    marginTop: 18,
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: Brand.ink,
  },
  disabled: { opacity: 0.45 },
  primaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Brand.paper,
  },
  secondary: {
    marginTop: 10,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Brand.lineStrong,
    backgroundColor: Brand.paper,
  },
  secondaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.forest,
  },
  pressed: { opacity: 0.7 },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(9, 24, 16, 0.42)",
  },
  sheet: {
    maxHeight: "78%",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: Brand.paper,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(16, 36, 26, 0.18)",
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 17,
    color: Brand.ink,
  },
  sheetDone: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.clay,
  },
  search: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper2,
    paddingHorizontal: 14,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: Brand.ink,
  },
  sheetList: { marginTop: 8 },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(16, 36, 26, 0.07)",
  },
  optionPressed: { opacity: 0.6 },
  optionText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Brand.ink,
  },
  emptyText: {
    paddingVertical: 22,
    textAlign: "center",
    fontFamily: FontFamily.sans,
    fontSize: 12.5,
    color: Brand.ink55,
  },
  footnote: {
    marginTop: 8,
    textAlign: "center",
    fontFamily: FontFamily.sans,
    fontSize: 11,
    color: Brand.ink55,
  },
  success: {
    flex: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 60,
    gap: 10,
  },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Brand.moss,
  },
  successActions: {
    width: "100%",
    maxWidth: 380,
    marginTop: 14,
  },
  successButton: { marginTop: 10 },
  eyebrow: {
    marginTop: 10,
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: Brand.clay,
  },
  code: {
    fontFamily: FontFamily.display,
    fontSize: 34,
    color: Brand.ink,
    textAlign: "center",
  },
  body: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 21,
    color: Brand.ink70,
    textAlign: "center",
  },
  errorText: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    color: "#B4462F",
  },
  errorRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 28,
    backgroundColor: Brand.paper2,
  },
  errorTitle: {
    fontFamily: FontFamily.display,
    fontSize: 24,
    color: Brand.ink,
    textAlign: "center",
  },
});
