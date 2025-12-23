import { RawUserEvent } from './types';

// Simple mock dataset: 12 users, random events near a few cities
const users = Array.from({ length: 12 }).map((_, i) => `user_${i + 1}`);

const seeds = [
  { lat: 40.75, lon: -73.99 }, // NYC
  { lat: 34.05, lon: -118.25 }, // LA
  { lat: 41.87, lon: -87.62 }, // Chicago
  { lat: 47.6, lon: -122.33 } // Seattle
];

function randBetween(a: number, b: number) {
  return a + Math.random() * (b - a);
}

export function generateMockEvents(): RawUserEvent[] {
  const events: RawUserEvent[] = [];
  for (const u of users) {
    const seed = seeds[Math.floor(Math.random() * seeds.length)];
    const n = 5 + Math.floor(Math.random() * 8); // 5-12 events per user
    for (let i = 0; i < n; i++) {
      const lat = seed.lat + randBetween(-0.05, 0.05);
      const lon = seed.lon + randBetween(-0.05, 0.05);
      const ts = new Date(Date.now() - Math.floor(Math.random() * 1000 * 60 * 60 * 24 * 30));
      // Occasionally add a sensitive tag
      const osm_tags = Math.random() < 0.05 ? ['amenity=hospital'] : [];
      events.push({
        user_id: u,
        event_type: Math.random() < 0.5 ? 'trip_start' : 'trip_end',
        latitude: lat,
        longitude: lon,
        timestamp: ts,
        osm_tags,
      });
    }
  }
  return events;
}

export const MOCK_CONSENTED_USER_IDS = new Set(Array.from(users).filter((_, i) => i % 2 === 0));
