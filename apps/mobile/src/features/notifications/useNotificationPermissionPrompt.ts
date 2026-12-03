import { useCallback, useEffect, useState } from "react";

import { authRepository } from "@/data";
import { registerPushToken } from "@/data/push-registration";
import {
  getPushPermissionState,
  requestPushPermission,
} from "@/data/push-notifications";
import {
  hasAnsweredPushPrompt,
  markPushPromptAnswered,
} from "@/data/push-prompt-storage";
import type { AuthRepository } from "@/domain/ports";

/**
 * Owns the in-app notification explainer. The OS dialog is only triggered
 * after the resident taps "Allow notifications" here.
 */
export function useNotificationPermissionPrompt(
  repository: AuthRepository = authRepository,
) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      const [state, answered] = await Promise.all([
        getPushPermissionState(),
        hasAnsweredPushPrompt(),
      ]);
      if (active && !answered && state === "undetermined") setVisible(true);
    })();

    return () => {
      active = false;
    };
  }, []);

  const dismiss = useCallback(async () => {
    setVisible(false);
    await markPushPromptAnswered();
  }, []);

  const allow = useCallback(async () => {
    setBusy(true);
    try {
      const granted = await requestPushPermission();
      if (granted) {
        const token = await repository.getSessionToken();
        if (token) await registerPushToken(token);
      }
    } finally {
      await markPushPromptAnswered();
      setBusy(false);
      setVisible(false);
    }
  }, [repository]);

  return { visible, busy, allow, dismiss };
}
