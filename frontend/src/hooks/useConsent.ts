import { useState, useEffect } from "react";
import { ConsentPreferences } from "../components/ConsentDialog/ConsentDialog";
import { getConsentPreferences, hasConsentFor } from "../utils/consentManager";

/**
 * Custom hook to access consent preferences throughout the app
 */
export function useConsent() {
  const [preferences, setPreferences] = useState<ConsentPreferences | null>(null);

  useEffect(() => {
    // Load initial preferences
    const consent = getConsentPreferences();
    setPreferences(consent?.preferences || null);

    // Listen for consent updates
    const handleConsentUpdate = (event: CustomEvent<ConsentPreferences>) => {
      setPreferences(event.detail);
    };

    const handleConsentCleared = () => {
      setPreferences(null);
    };

    window.addEventListener("consentUpdated", handleConsentUpdate as EventListener);
    window.addEventListener("consentCleared", handleConsentCleared as EventListener);

    return () => {
      window.removeEventListener("consentUpdated", handleConsentUpdate as EventListener);
      window.removeEventListener("consentCleared", handleConsentCleared as EventListener);
    };
  }, []);

  return {
    preferences,
    hasConsent: preferences !== null,
    canUseFeature: (feature: keyof ConsentPreferences) => hasConsentFor(feature),
  };
}
