import { useEffect, useRef, useState } from "react";

import { authRepository } from "@/data";
import { checkAppUpgrade } from "@/data/app-upgrade";
import { hasSeenOnboarding } from "@/data/onboarding-storage";
import type { AuthRepository } from "@/domain/ports";

/**
 * Restores a stored session when the intro mounts. Signed-in (or offline with
 * a cached session) users are sent home. Signed-out users only see the intro
 * on their first visit; once it has been completed or skipped, they go
 * straight to login. A newly installed APK wipes cached data and goes
 * straight to login.
 */
export function useOnboardingViewModel(
  onReturningUser: () => void,
  onReturningSignedOut: () => void,
  repository: AuthRepository = authRepository,
  checkUpgrade: typeof checkAppUpgrade = checkAppUpgrade,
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

    (async () => {
      const upgrade = await checkUpgrade().catch(() => "none" as const);
      if (!active) return;

      if (upgrade === "upgraded") {
        signedOutRef.current();
        return;
      }

      const result = await repository
        .restoreSession()
        .catch(() => ({ status: "none" as const }));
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
    })();

    return () => {
      active = false;
    };
  }, [repository, checkUpgrade]);

  return { checkingSession };
}
