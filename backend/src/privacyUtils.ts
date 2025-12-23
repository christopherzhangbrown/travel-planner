import crypto from 'crypto';

// Salt used for hashing dataset ids in this prototype. In production, use a secure KMS.
const SALT = process.env.DATASET_SALT || 'dev-salt-please-rotate';

export function hashUserId(userId: string): string {
  return crypto.createHash('sha256').update(userId + SALT).digest('hex');
}

export function generalizeLocation(lat: number, lon: number): string {
  const gridLat = Math.round(lat * 10) / 10;
  const gridLon = Math.round(lon * 10) / 10;
  // Format with one decimal place (e.g., 34 -> 34.0)
  const latStr = (Object.is(gridLat, -0) ? 0 : gridLat).toFixed(1);
  const lonStr = (Object.is(gridLon, -0) ? 0 : gridLon).toFixed(1);
  return `grid_${latStr}_${lonStr}`;
}

export function generalizeTime(ts: Date): string {
  const hour = ts.getUTCHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

const SENSITIVE_OSM_TAGS = new Set([
  'amenity=clinic',
  'amenity=doctors',
  'amenity=hospital',
  'healthcare',
  'amenity=place_of_worship',
  'amenity=monastery',
  'amenity=social_facility',
  'social_facility=group_home',
  'social_facility=shelter',
  'amenity=community_centre',
  'office=therapist',
  'office=counsellor'
]);

export function isSensitive(osmTags?: string[]): boolean {
  if (!osmTags || osmTags.length === 0) return false;
  for (const t of osmTags) {
    const tag = t.trim().toLowerCase();
    if (SENSITIVE_OSM_TAGS.has(tag)) return true;
    // also check prefix matches like "healthcare=*" simplified to 'healthcare'
    const key = tag.split('=')[0];
    if (SENSITIVE_OSM_TAGS.has(key)) return true;
  }
  return false;
}
