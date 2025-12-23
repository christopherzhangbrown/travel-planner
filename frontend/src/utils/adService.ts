import { hasConsentFor } from "./consentManager";

const AD_SERVER_URL = "http://cs0320-ci.cs.brown.edu:3233/getad";

export interface AdData {
  id: number;
  title: string;
  description: string;
  keywords: string[];
  url: string;
  city: string;
  state: string;
  country: string;
  category: string[];
}

export interface AdRequestParams {
  keywords?: string;
  city?: string;
  state?: string;
  country?: string;
  categories?: string;
  excludeKeywords?: string;
  excludeCity?: string;
  excludeState?: string;
  excludeCountry?: string;
  excludeCategories?: string;
}

/**
 * Fetch an ad from the mock ad server based on user consent and preferences
 */
export async function fetchAd(params: AdRequestParams = {}): Promise<AdData | null> {
  // Check if user has consented to marketing (ads)
  if (!hasConsentFor("marketing")) {
    console.log("⚠️ Ads disabled: User has not consented to marketing");
    return null;
  }

  try {
    // Build query string from parameters
    const queryParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value) {
        queryParams.append(key, value);
      }
    });

    const url = queryParams.toString() 
      ? `${AD_SERVER_URL}?${queryParams.toString()}`
      : AD_SERVER_URL;

    console.log("📢 Fetching ad from:", url);

    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Ad server returned ${response.status}`);
    }

    const responseData = await response.json();
    
    // Handle both response formats: {ad: {...}} or {...}
    const adData: AdData = responseData.ad || responseData;
    console.log("✅ Ad fetched:", adData.title);
    
    return adData;
  } catch (error) {
    console.error("❌ Error fetching ad:", error);
    return null;
  }
}

/**
 * Extract city name from full destination string
 * e.g., "San Francisco, CA, USA" -> "San Francisco"
 */
function extractCityName(destination: string): string {
  // Split by comma and take the first part (usually the city)
  return destination.split(',')[0].trim();
}

/**
 * Fetch targeted ads based on user's travel preferences and location data
 * This uses functional consent to access user's saved trip data
 */
export async function fetchTargetedAd(
  destination?: string,
  activities?: string[]
): Promise<AdData | null> {
  // Requires both functional (to access trip data) and marketing (to show targeted ads)
  if (!hasConsentFor("functional") || !hasConsentFor("marketing")) {
    console.log("⚠️ Targeted ads disabled: Insufficient consent");
    return fetchAd(); // Fall back to generic ad if marketing is enabled
  }

  const params: AdRequestParams = {};

  // Use destination for location targeting - extract just the city name
  if (destination) {
    const cityName = extractCityName(destination);
    params.city = cityName;
    console.log(`🎯 Targeting ads for city: "${cityName}" (from "${destination}")`);
  }

  // Use activities as keywords
  if (activities && activities.length > 0) {
    params.keywords = activities.join(",");
  }

  // Target travel-related categories
  params.categories = "Travel,Lifestyle,Entertainment,Food & Dining,Shopping";

  return fetchAd(params);
}

/**
 * Fetch a random generic ad (non-personalized)
 * Used when user has marketing consent but not functional consent
 */
export async function fetchGenericAd(): Promise<AdData | null> {
  if (!hasConsentFor("marketing")) {
    return null;
  }

  // Exclude sensitive categories for generic ads
  return fetchAd({
    excludeCategories: "Adult,Politics,Religion,Healthcare",
  });
}
