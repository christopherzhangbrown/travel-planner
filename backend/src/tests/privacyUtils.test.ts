import { describe, it, expect } from 'vitest';
import { hashUserId, generalizeLocation, generalizeTime, isSensitive } from '../privacyUtils';

describe('privacyUtils', () => {
  it('hashUserId is deterministic and non-empty', () => {
    const a = hashUserId('user_1');
    const b = hashUserId('user_1');
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it('generalizeLocation rounds to 0.1 grid', () => {
    // 40.75432 -> 40.8, -73.98765 -> -74.0
    expect(generalizeLocation(40.75432, -73.98765)).toBe('grid_40.8_-74.0');
    expect(generalizeLocation(34.0495, -118.2498)).toBe('grid_34.0_-118.2');
  });

  it('generalizeTime maps to buckets (UTC)', () => {
    const morning = new Date('2025-11-07T08:00:00Z');
    const night = new Date('2025-11-07T02:00:00Z');
    expect(generalizeTime(morning)).toBe('morning');
    expect(generalizeTime(night)).toBe('night');
  });

  it('isSensitive detects blocklist tags', () => {
    expect(isSensitive(['amenity=hospital'])).toBe(true);
    expect(isSensitive(['shop=supermarket'])).toBe(false);
    expect(isSensitive(['healthcare=specialist'])).toBe(true);
  });
});
