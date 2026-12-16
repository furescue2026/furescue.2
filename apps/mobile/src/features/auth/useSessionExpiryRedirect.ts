import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { expireSessionIfEnded, subscribeSessionExpired } from "@/data";

const EXPIRY_CHECK_MS = 30_000;

/**
 * Sends the user back to sign-in when their session ends — either from a
 * rejected request or from the token's own expiry time.
 */
export function useSessionExpiryRedirect(): void {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const redirect = () => {
      const current = pathRef.current;
      if (current === "/login" || current === "/onboarding") return;
      router.replace("/login");
    };

    const unsubscribe = subscribeSessionExpired(redirect);
    const check = () => {
      void expireSessionIfEnded().catch(() => undefined);
    };

    check();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") check();
    }, EXPIRY_CHECK_MS);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });

    return () => {
      unsubscribe();
      clearInterval(timer);
      appState.remove();
    };
  }, [router]);
}
