import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { communityDataSource } from "@/data";
import type { CommunityDataSource } from "@/data";
import type {
  CommunityPhotoUpload,
  CommunityPost,
  NewCommunityPost,
} from "@/domain/community";

interface CommunityOptions {
  data?: CommunityDataSource;
}

/** How often the feed silently re-syncs while the app is in the foreground. */
const SYNC_INTERVAL_MS = 15_000;

/**
 * Presentation state for the resident community adoption feed: loading the
 * feed and submitting a new adoption post.
 */
export function useCommunityViewModel({
  data = communityDataSource,
}: CommunityOptions = {}) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    const items = await data.loadFeed();
    setPosts(items);
    setError(null);
  }, [data]);

  useEffect(() => {
    let active = true;

    data
      .getCurrentUserId()
      .then((id) => {
        if (active) setCurrentUserId(id);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [data]);

  useEffect(() => {
    let active = true;

    load()
      .catch((cause) => {
        if (active) {
          setPosts([]);
          setError(
            cause instanceof Error ? cause.message : "Couldn't load the feed.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load]);

  const reload = useCallback(async () => {
    try {
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn't load the feed.",
      );
    }
  }, [load]);

  /** Pull-to-refresh: shows the platform spinner and reports failures. */
  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn't load the feed.",
      );
    } finally {
      setRefreshing(false);
      inFlight.current = false;
    }
  }, [load]);

  /** Background re-sync: stays quiet so the list never flashes a spinner. */
  const sync = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await load();
    } catch {
      // Keep the last known feed on a network hiccup.
    } finally {
      inFlight.current = false;
    }
  }, [load]);

  // Live feed: re-sync on an interval and whenever the app returns to the
  // foreground, so published or hidden posts appear without pulling down.
  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void sync();
    }, SYNC_INTERVAL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });

    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [sync]);

  // Returning to the Feed tab re-syncs once, without a spinner.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void sync();
    }, [sync]),
  );

  const clearNotice = useCallback(() => setNotice(null), []);
  const clearActionError = useCallback(() => setSubmitError(null), []);

  const uploadPhoto = useCallback(
    async (photo: CommunityPhotoUpload): Promise<string> => {
      return data.uploadPhoto(photo);
    },
    [data],
  );

  const submit = useCallback(
    async (input: NewCommunityPost): Promise<boolean> => {
      setSubmitting(true);
      setSubmitError(null);
      setNotice(null);

      try {
        const created = await data.createPost(input);
        // Pending posts appear at the top so the author sees their submission.
        setPosts((current) => [created, ...current]);
        setNotice(
          "Your post was submitted. The City Vet team will review it before it appears publicly.",
        );
        return true;
      } catch (cause) {
        setSubmitError(
          cause instanceof Error
            ? cause.message
            : "We couldn't submit your adoption post.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [data],
  );

  const editPost = useCallback(
    async (id: string, input: NewCommunityPost): Promise<boolean> => {
      setSubmitting(true);
      setSubmitError(null);
      setNotice(null);

      try {
        const updated = await data.updatePost(id, input);
        setPosts((current) =>
          current.map((post) => (post.id === id ? updated : post)),
        );
        setNotice(
          "Your changes were saved. The post goes back to review before it appears publicly.",
        );
        return true;
      } catch (cause) {
        setSubmitError(
          cause instanceof Error
            ? cause.message
            : "We couldn't save your changes.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [data],
  );

  const removePost = useCallback(
    async (id: string): Promise<boolean> => {
      setRemovingId(id);
      setSubmitError(null);
      setNotice(null);

      try {
        await data.deletePost(id);
        setPosts((current) => current.filter((post) => post.id !== id));
        setNotice("Your post was deleted.");
        return true;
      } catch (cause) {
        setSubmitError(
          cause instanceof Error
            ? cause.message
            : "We couldn't delete your post.",
        );
        return false;
      } finally {
        setRemovingId(null);
      }
    },
    [data],
  );

  return {
    posts,
    currentUserId,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    submitting,
    removingId,
    submitError,
    notice,
    clearNotice,
    clearActionError,
    uploadPhoto,
    submit,
    editPost,
    removePost,
  };
}
