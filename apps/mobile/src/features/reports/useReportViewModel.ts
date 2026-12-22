import * as Location from "expo-location";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ApiError,
  authRepository,
  reportSubmissionDataSource,
  reportSync,
} from "@/data";
import type { ReportSubmissionDataSource } from "@/data";
import type { Barangay } from "@/domain/auth";
import { inferBarangay } from "@/domain/barangay-location";
import type { AuthRepository } from "@/domain/ports";
import type {
  OfflineReportSync,
  QueuedReport,
  ReportSubmitResult,
} from "@/domain/report-offline";
import { MAX_REPORT_PHOTOS } from "@/domain/report-submission";
import type {
  Coordinates,
  CreatedReport,
  NewReportInput,
  ReportMedia,
  ReportPhotoUpload,
} from "@/domain/report-submission";

import { useNetworkStatus } from "./useNetworkStatus";

type ReportDraft = Omit<NewReportInput, "latitude" | "longitude" | "media">;

function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "NETWORK_ERROR";
}

const LOCATION_TIMEOUT_MS = 60000;

/**
 * Streams a live GPS fix and resolves on the first reading. A continuous
 * subscription typically delivers a position sooner than
 * `getCurrentPositionAsync`, which waits for the requested accuracy before
 * resolving. Only freshly measured coordinates are used — never a cached fix.
 *
 * High accuracy deliberately targets the GPS radio (no network assistance),
 * so this keeps working while the device is offline.
 */
function getLivePosition(timeoutMs: number): Promise<Location.LocationObject> {
  return new Promise<Location.LocationObject>((resolve, reject) => {
    let subscription: Location.LocationSubscription | null = null;
    let settled = false;
    let timer: ReturnType<typeof setTimeout>;

    const finish = (settle: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      subscription?.remove();
      settle();
    };

    timer = setTimeout(
      () => finish(() => reject(new Error("location-timeout"))),
      timeoutMs,
    );

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: 0,
        timeInterval: 1000,
      },
      (position) => finish(() => resolve(position)),
    )
      .then((next) => {
        if (settled) next.remove();
        else subscription = next;
      })
      .catch((error) => finish(() => reject(error)));
  });
}

/**
 * Owns the report form's async concerns: current coordinates, the public
 * barangay list, and delivery. Offline (or a dropped connection) parks the
 * report in the local queue instead of losing it.
 */
export function useReportViewModel(
  data: ReportSubmissionDataSource = reportSubmissionDataSource,
  sync: OfflineReportSync = reportSync,
  auth: AuthRepository = authRepository,
) {
  const { online } = useNetworkStatus();
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [barangaysLoading, setBarangaysLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedReport | null>(null);
  const [saved, setSaved] = useState<QueuedReport | null>(null);
  const [photos, setPhotos] = useState<ReportPhotoUpload[]>([]);

  const locate = useCallback(async (): Promise<Coordinates | null> => {
    setLocating(true);
    setLocationError(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocationError(
          "Location access is off. Turn on location to see your position.",
        );
        return null;
      }

      // Permission can be granted while the device's own location toggle is
      // off; that always fails the GPS read, so surface it clearly.
      if (!(await Location.hasServicesEnabledAsync())) {
        setLocationError(
          "Location is off on your device. Turn it on to pin the report.",
        );
        return null;
      }

      // Stream for a live GPS fix and take the first reading. This is a
      // satellite-only fix, so it works with no connection; give it long
      // enough for a cold lock instead of failing early.
      const position = await getLivePosition(LOCATION_TIMEOUT_MS);
      const next = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setCoordinates(next);
      return next;
    } catch {
      setLocationError(
        "Still searching for GPS. Move somewhere with a clear view of the sky and tap Refresh location.",
      );
      return null;
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    void locate();
  }, [locate]);

  useEffect(() => {
    let active = true;

    auth
      .loadBarangays()
      .then((list) => {
        if (active) setBarangays(list);
      })
      .catch(() => {
        // Barangay is optional; the server falls back to the account's barangay.
      })
      .finally(() => {
        if (active) setBarangaysLoading(false);
      });

    return () => {
      active = false;
    };
  }, [auth]);

  const addPhotos = useCallback((uploads: ReportPhotoUpload[]) => {
    if (uploads.length === 0) return;

    setPhotos((current) => {
      const next = [...current];
      for (const upload of uploads) {
        if (next.length >= MAX_REPORT_PHOTOS) break;
        if (next.some((item) => item.uri === upload.uri)) continue;
        next.push(upload);
      }
      return next;
    });
  }, []);

  const removePhoto = useCallback((uri: string) => {
    setPhotos((current) => current.filter((item) => item.uri !== uri));
  }, []);

  const detectedBarangayId = useMemo(
    () =>
      coordinates
        ? (inferBarangay(
            coordinates.latitude,
            coordinates.longitude,
            barangays,
          )?.id ?? null)
        : null,
    [coordinates, barangays],
  );

  const submit = useCallback(
    async (draft: ReportDraft): Promise<ReportSubmitResult | null> => {
      if (!coordinates) {
        setError("We need your location before sending the report.");
        return null;
      }
      if (photos.length === 0) {
        setError("Add at least one photo of the animal before sending the report.");
        return null;
      }

      setSubmitting(true);
      setError(null);

      const input: NewReportInput = {
        ...draft,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      };

      try {
        if (!online) {
          const queued = await saveOffline(sync, auth, input, photos);
          setSaved(queued);
          return { status: "saved", report: queued };
        }

        const media: ReportMedia[] = [];
        for (const photo of photos) {
          const fileUrl = await data.uploadPhoto(photo);
          media.push({
            mediaType: "photo",
            fileUrl,
          });
        }

        const result = await data.createReport({ ...input, media });
        setCreated(result);
        return { status: "submitted", report: result };
      } catch (cause) {
        // A connection that drops mid-submit is still a save, not a failure.
        if (isNetworkError(cause)) {
          const queued = await saveOffline(sync, auth, input, photos);
          setSaved(queued);
          return { status: "saved", report: queued };
        }

        setError(
          cause instanceof Error ? cause.message : "We couldn't submit your report.",
        );
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [auth, coordinates, data, online, photos, sync],
  );

  const reset = useCallback(() => {
    setCreated(null);
    setSaved(null);
    setError(null);
    setPhotos([]);
    void locate();
  }, [locate]);

  return {
    coordinates,
    setCoordinates,
    locating,
    locationError,
    retryLocation: locate,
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
  };
}

/** Persists a report for automatic delivery once the connection returns. */
async function saveOffline(
  sync: OfflineReportSync,
  auth: AuthRepository,
  input: NewReportInput,
  photos: ReportPhotoUpload[],
): Promise<QueuedReport> {
  const userId = (await auth.getCachedUser())?.id;
  const { media: _media, ...draft } = input;
  return sync.enqueue(draft, photos, userId);
}
