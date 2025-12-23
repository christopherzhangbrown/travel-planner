/**
 * Example: Using Consent with Firebase Features
 * 
 * This file demonstrates how to respect user consent preferences
 * when using Firebase features like saving trips.
 */

import { hasConsentFor } from "../utils/consentManager";

/**
 * Example: Save trip respecting consent preferences
 */
export async function saveTrip(tripData: any) {
  // Check if user has consented to functional features
  if (!hasConsentFor("functional")) {
    console.warn("User has not consented to functional features. Trip not saved.");
    return {
      success: false,
      message: "Please enable functional features in Privacy Settings to save trips.",
    };
  }

  // Proceed with saving to Firebase
  try {
    // Your Firebase save logic here
    console.log("Saving trip to Firebase:", tripData);
    return {
      success: true,
      message: "Trip saved successfully!",
    };
  } catch (error) {
    console.error("Error saving trip:", error);
    return {
      success: false,
      message: "Failed to save trip.",
    };
  }
}

/**
 * Example: Track analytics event respecting consent
 */
export function trackEvent(eventName: string, properties?: any) {
  // Check if user has consented to analytics
  if (!hasConsentFor("analytics")) {
    console.log("Analytics disabled by user preference");
    return;
  }

  // Proceed with analytics tracking
  console.log("Tracking event:", eventName, properties);
  // Your analytics code here (e.g., Google Analytics, Mixpanel)
}

/**
 * Example: Show personalized recommendations respecting consent
 */
export function getPersonalizedRecommendations(userId: string) {
  // Check if user has consented to marketing features
  if (!hasConsentFor("marketing")) {
    console.log("Marketing features disabled by user preference");
    // Return generic recommendations instead
    return getGenericRecommendations();
  }

  // Proceed with personalized recommendations
  console.log("Getting personalized recommendations for:", userId);
  // Your personalization logic here
}

function getGenericRecommendations() {
  // Return non-personalized content
  return [];
}

/**
 * Example: React component using consent
 */
/*
import { useConsent } from "../hooks/useConsent";

function SaveTripButton({ tripData }: { tripData: any }) {
  const { canUseFeature } = useConsent();
  
  const handleSave = async () => {
    if (!canUseFeature("functional")) {
      alert("Please enable functional features in Privacy Settings to save trips.");
      return;
    }
    
    await saveTrip(tripData);
  };
  
  return (
    <button onClick={handleSave}>
      Save Trip {!canUseFeature("functional") && "🔒"}
    </button>
  );
}
*/
