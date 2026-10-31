import { useCallback, useEffect, useState } from "react";
import { useChatAuth } from "../auth/useChatAuth";

/**
 * Hook to manage first-time welcome/intro popup modals for features.
 * Automatically scopes visibility to the authenticated user ID so every newly
 * created account or user receives the introductory modal on first visit.
 */
export function useFeatureIntroModal(featureKey: string) {
  const { user } = useChatAuth();
  const userId = user?.uid ?? null;

  // Key is scoped per user account and versioned (v4: optimized centered borderless spectacle card).
  const storageKey = userId
    ? `sara_${featureKey}_intro_v4_${userId}`
    : `sara_${featureKey}_intro_v4`;

  const [isOpen, setIsOpen] = useState<boolean>(() => {
    try {
      if (typeof window === "undefined") return false;
      return localStorage.getItem(storageKey) !== "true";
    } catch {
      return false;
    }
  });

  // Re-evaluate when user logs in, switches accounts, or creates a new account
  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      const seen = localStorage.getItem(storageKey) === "true";
      setIsOpen(!seen);
    } catch {
      setIsOpen(false);
    }
  }, [storageKey]);

  const closeIntro = useCallback(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(storageKey, "true");
      }
    } catch {
      // ignore storage errors
    }
    setIsOpen(false);
  }, [storageKey]);

  const openIntro = useCallback(() => {
    setIsOpen(true);
  }, []);

  return {
    isOpen,
    closeIntro,
    openIntro,
  };
}

export default useFeatureIntroModal;
