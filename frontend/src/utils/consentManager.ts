import { ConsentPreferences } from "../components/ConsentDialog/ConsentDialog";

const CONSENT_STORAGE_KEY = "travel_planner_consent";
const CONSENT_VERSION = "1.0"; // Increment when privacy policy changes

export interface StoredConsent {
  preferences: ConsentPreferences;
  version: string;
  accepted: boolean;
}

/**
 * Save user consent preferences to localStorage
 */
export function saveConsentPreferences(preferences: ConsentPreferences): void {
  const consent: StoredConsent = {
    preferences,
    version: CONSENT_VERSION,
    accepted: true,
  };
  localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  
  // Emit custom event so other parts of the app can react
  window.dispatchEvent(new CustomEvent("consentUpdated", { detail: preferences }));
}

/**
 * Get stored consent preferences
 */
export function getConsentPreferences(): StoredConsent | null {
  const stored = localStorage.getItem(CONSENT_STORAGE_KEY);
  if (!stored) return null;

  try {
    const consent: StoredConsent = JSON.parse(stored);
    
    // Check if consent version is outdated
    if (consent.version !== CONSENT_VERSION) {
      return null; // Force re-consent if version changed
    }
    
    return consent;
  } catch (error) {
    console.error("Error parsing consent preferences:", error);
    return null;
  }
}

/**
 * Check if user has given consent
 */
export function hasConsent(): boolean {
  const consent = getConsentPreferences();
  return consent !== null && consent.accepted;
}

/**
 * Check if a specific consent category is enabled
 */
export function hasConsentFor(category: keyof ConsentPreferences): boolean {
  const consent = getConsentPreferences();
  if (!consent) return false;
  return consent.preferences[category] === true;
}

/**
 * Clear all consent data (for testing or user request)
 */
export function clearConsent(): void {
  localStorage.removeItem(CONSENT_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent("consentCleared"));
}

/**
 * Check if consent is required (first time or version changed)
 */
export function isConsentRequired(): boolean {
  return !hasConsent();
}
