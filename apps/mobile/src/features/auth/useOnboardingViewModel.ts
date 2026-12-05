import { useEffect, useRef, useState } from "react";

import { authRepository } from "@/data";
import { hasSeenOnboarding } from "@/data/onboarding-storage";
import type { AuthRepository } from "@/domain/ports";

/**
 * Restores a stored session when the intro mounts. Signed-in (or offline with
 * a cached session) users are sent home. Signed-out users only see the intro
 * on their first visit; once it has been completed or skipped, they go
 * straight to login.
 */
export function useOnboardingViewModel(
  onReturningUser: () => void,
  onReturningSignedOut: () => void,
  repository: AuthRepository = authRepository,
) {
  const [checkingSession, setCheckingSession] = useState(true);
  const returningRef = useRef(onReturningUser);
  const signedOutRef = useRef(onReturningSignedOut);

  useEffect(() => {
    returningRef.current = onReturningUser;
    signedOutRef.current = onReturningSignedOut;
  }, [onReturningUser, onReturningSignedOut]);

  useEffect(() => {
    let active = true;

    repository
      .restoreSession()
      .catch(() => ({ status: "none" as const }))
      .then(async (result) => {
        if (!active) return;

        if (result.status === "valid" || result.status === "offline") {
          returningRef.current();
          return;
        }

        const seen = await hasSeenOnboarding();
        if (!active) return;

        if (seen) {
          signedOutRef.current();
          return;
        }

        setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [repository]);

  return { checkingSession };
}
