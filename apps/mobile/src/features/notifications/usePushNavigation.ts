import { useRouter, type Href } from "expo-router";
import { useEffect, useRef } from "react";

import { authRepository } from "@/data";
import { loadNotifications } from "@/data/notifications-module";
import { ensurePushChannel } from "@/data/push-notifications";
import { notificationTargetPath } from "@/domain/notifications";

interface PushResponseLike {
  notification: {
    request: {
      identifier: string;
      content: { data?: Record<string, unknown> };
    };
  };
}

function targetFromResponse(
  response: PushResponseLike,
  viewerRole?: string | null,
): string | null {
  const data = response.notification.request.content.data;
  const referenceType =
    typeof data?.referenceType === "string" ? data.referenceType : null;
  const referenceId =
    typeof data?.referenceId === "string" ? data.referenceId : null;

  if (!referenceType) return null;
  return notificationTargetPath({ referenceType, referenceId }, viewerRole);
}

/**
 * Routes notification taps (including a cold start from a push) to the screen
 * for the referenced report, adoption application, conversation, or animal.
 * Keeps navigation out of the data layer; `enabled` waits for the navigator.
 */
export function usePushNavigation(enabled = true): void {
  const router = useRouter();
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let subscription: { remove: () => void } | undefined;

    void (async () => {
      await ensurePushChannel();

      const Notifications = await loadNotifications();
      if (!Notifications || !active) return;

      const viewer = await authRepository.getCachedUser();
      const viewerRole = viewer?.role ?? null;

      const open = (response: PushResponseLike) => {
        const identifier = response.notification.request.identifier;
        if (handled.current.has(identifier)) return;

        handled.current.add(identifier);
        if (handled.current.size > 25) {
          const oldest = handled.current.values().next().value;
          if (oldest) handled.current.delete(oldest);
        }

        const path = targetFromResponse(response, viewerRole);
        if (path) router.push(path as Href);
      };

      subscription = Notifications.addNotificationResponseReceivedListener(
        (response) => open(response as unknown as PushResponseLike),
      );

      // The response that launched the app isn't delivered to the listener.
      const last = await Notifications.getLastNotificationResponseAsync();
      if (last && active) open(last as unknown as PushResponseLike);
    })();

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [enabled, router]);
}
