# Privacy-Safe Data Export Design (Task C)

**Date:** November 7, 2025  
**Sprint:** 9  
**Implementation Tier:** Tier 1 (Region-level aggregates)

---

## Overview

This document outlines the implementation plan for a privacy-preserving data export endpoint that allows sharing user activity data with third parties while protecting individual privacy through consent gating, pseudonymization, and spatial/temporal generalization.

---

## Endpoint Specification

### Basic Details
- **Endpoint:** `GET /data-request`
- **Authentication:** None (for MVP; authentication deferred to future iteration)
- **Authorization/Access Tiers:** Implementing Tier 1 only (region-level aggregates)
- **Pagination:** Not implemented in MVP

### Response Format
```json
{
  "metadata": {
    "request_timestamp": "2025-11-07T10:30:00Z",
    "total_records": 150,
    "tier": "region-aggregates",
    "privacy_notice": "Data has been pseudonymized and generalized..."
  },
  "records": [
    {
      "dataset_id": "abc123hash",
      "region_id": "grid_40.7_-74.0",
      "location_category": "urban",
      "time_bucket": "morning",
      "opt_in_flag": true
    }
  ]
}
```

---

## Data Pipeline Architecture

### 1. Raw Event Collection (Mocked)
**Design Choice:** In production, raw events would be collected from:
- Trip events (start, end, waypoints)
- Saved pins/locations
- User uploads

**MVP Implementation:** Create mock data structures representing user activity.

**Encryption (Design Documentation):**
- Raw events would be encrypted at rest using AES-256-GCM
- Encryption keys managed via secure key management service (e.g., AWS KMS, Google Cloud KMS)
- Only ETL pipeline and audit services have decryption access
- Keys rotated every 90 days
- **MVP:** Encryption not implemented; documented as critical production requirement

### 2. Consent Gating (Mocked)
**Design Choice:** Only process data for users who explicitly opted in.

**Production Approach:**
- Firebase collection: `user_consents` with fields:
  ```typescript
  {
    user_id: string;
    consented: boolean;
    consent_timestamp: timestamp;
    consent_version: string;
  }
  ```

**MVP Implementation:** 
- Mock consent data with hardcoded list of consented user IDs
- Filter out non-consented users early in pipeline

### 3. Pseudonymization
**Approach:** Hash user identifiers to create non-reversible dataset IDs.

**Implementation:**
- `dataset_id = SHA-256(user_id + salt)`
- Salt stored securely, rotated periodically
- Same user → same dataset_id (deterministic hashing)
- Cannot reverse dataset_id → user_id

**Fields Excluded from Export:**
- ❌ Raw user_id, firebase_uid, account_id
- ❌ Email, phone, real name
- ❌ Any persistent identifier visible to third parties

### 4. Spatial Generalization (Grid Snapping)
**Approach:** Round coordinates to nearest 0.1° to create ~11km grid cells.

**Implementation:**
```typescript
function generalizeLocation(lat: number, lon: number): string {
  const gridLat = Math.round(lat * 10) / 10;
  const gridLon = Math.round(lon * 10) / 10;
  return `grid_${gridLat}_${gridLon}`;
}
```

**Rationale:**
- 0.1° ≈ 11.1 km at equator (varies by latitude)
- Large enough to prevent home address identification
- Small enough for city/metro-level targeting
- Simpler than reverse-geocoding to city names
- No external API dependencies

**Fields Excluded:**
- ❌ Raw lat/lon pairs
- ❌ Exact addresses
- ❌ Place names
- ❌ Saved pin labels

### 5. Temporal Generalization (Time Buckets)
**Approach:** Generalize timestamps to time-of-day buckets.

**Implementation:**
```typescript
function generalizeTime(timestamp: Date): string {
  const hour = timestamp.getHours();
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}
```

**Fields Excluded:**
- ❌ Exact timestamps (ISO strings with seconds/milliseconds)
- ❌ Precise event timings
- ❌ Sub-hour granularity

### 6. Sensitive Category Filtering
**Approach:** Implement OSM tag blocklist to exclude sensitive locations.

**Blocklist Categories:**
```typescript
const SENSITIVE_OSM_TAGS = [
  "amenity=clinic",
  "amenity=doctors",
  "amenity=hospital",
  "healthcare=*",
  "amenity=place_of_worship",
  "amenity=monastery",
  "amenity=social_facility",
  "social_facility=group_home",
  "social_facility=shelter",
  "amenity=community_centre",
  "office=therapist",
  "office=counsellor"
];
```

**Rationale:**
- Protects health information (HIPAA considerations)
- Protects religious beliefs
- Protects vulnerable populations (shelters, social services)
- Conservative approach: err on side of privacy

**Implementation:**
- Check OSM tags for each location event
- If any tag matches blocklist, exclude entire event from export
- Log exclusion count (but not specific locations)

### 7. Aggregation (Deferred)
**Design Choice:** Tier 1 focuses on individual pseudonymized records.

**Future Implementation (Tier 1 Enhancement):**
- Aggregate trips per region_id
- Count unique dataset_ids per region
- Calculate average trips per time_bucket
- Popular region-to-region flows

**MVP:** Return individual records; aggregation deferred to future sprint.

---

## Included vs Excluded Fields

### ✅ Included in Export
| Field | Description | Example |
|-------|-------------|---------|
| `dataset_id` | Hashed user identifier | `"a3f2e1..."` |
| `region_id` | Grid-snapped location | `"grid_40.7_-74.0"` |
| `location_category` | General category (future) | `"urban"`, `"suburban"` |
| `time_bucket` | Generalized time | `"morning"`, `"evening"` |
| `opt_in_flag` | Consent status | `true` |

### ❌ Excluded from Export
| Field | Reason |
|-------|--------|
| Raw lat/lon coordinates | Identifies home/work addresses |
| Exact timestamps | Activity pattern fingerprinting |
| Addresses, place names | Directly identifiable |
| User ID, email, phone | Personal identifiers |
| Firebase UID, account ID | System identifiers |
| Sensitive location tags | Health/belief privacy |

---

## Audit Logging

**Approach:** Log all data requests to console for MVP.

**Log Format:**
```typescript
{
  timestamp: "2025-11-07T10:30:00Z",
  endpoint: "/data-request",
  requester_ip: "192.168.1.1",
  tier_requested: "region-aggregates",
  filters_applied: {},
  records_returned: 150,
  consented_users_count: 75,
  excluded_sensitive_count: 12
}
```

**Production Enhancement:**
- Store in dedicated Firebase collection or logging service
- Retention policy: 2 years minimum
- Searchable by timestamp, requester, tier
- Alerts for unusual access patterns

---

## Mock Data Structure

### Input: Raw User Events
```typescript
interface RawUserEvent {
  user_id: string;
  event_type: "trip_start" | "trip_end" | "saved_pin";
  latitude: number;
  longitude: number;
  timestamp: Date;
  osm_tags?: string[];
}
```

### Output: Privacy-Safe Record
```typescript
interface PrivacySafeRecord {
  dataset_id: string;        // SHA-256(user_id)
  region_id: string;         // "grid_40.7_-74.0"
  location_category?: string; // future enhancement
  time_bucket: string;       // "morning" | "afternoon" | "evening" | "night"
  opt_in_flag: boolean;      // true (filtered at pipeline entry)
}
```

---

## Implementation Checklist

- [ ] Create mock raw event data (10-20 users, 50-100 events)
- [ ] Implement `hashUserId()` for pseudonymization
- [ ] Implement `generalizeLocation()` for grid snapping
- [ ] Implement `generalizeTime()` for time buckets
- [ ] Implement sensitive tag blocklist filtering
- [ ] Create consent mock data (hardcoded consented user list)
- [ ] Build `/data-request` handler with full pipeline
- [ ] Add audit logging to console
- [ ] Write tests for each transformation function
- [ ] Document API in README or OpenAPI spec

---

## Future Enhancements (Out of Scope for MVP)

1. **Access Tiers:**
   - Tier 2: More granular pseudonymized data (0.01° grid)
   - Tier 3: Raw data for trusted partners (legal agreements)
   - Authentication/authorization per tier

2. **Aggregation:**
   - Pre-computed region statistics
   - Popular routes (origin-destination matrices)
   - Time-series analysis (hourly/daily patterns)

3. **Differential Privacy:**
   - Add calibrated noise to aggregates (Laplace mechanism)
   - K-anonymity guarantees (minimum users per region)

4. **Encryption:**
   - Implement AES-256-GCM for raw event storage
   - Key rotation automation
   - Encrypted data lake integration

5. **Advanced Filtering:**
   - Date range queries
   - Region-specific exports
   - Activity type filtering

6. **Compliance:**
   - GDPR Article 25 (privacy by design)
   - CCPA opt-out mechanisms
   - HIPAA safe harbor de-identification

---

## Justification for Design Choices

### Why Grid Snapping (0.1°) Instead of Noise Injection?

**Grid Snapping Advantages:**
1. **Predictable Privacy Guarantees:** 
   - 0.1° ≈ 11km cells provide consistent k-anonymity
   - Easy to reason about privacy loss
   - No risk of noise accidentally exposing true location

2. **Utility for Analytics:**
   - Clean region boundaries enable aggregation
   - Consistent grid simplifies spatial joins
   - Works well with GIS tools

3. **Implementation Simplicity:**
   - Deterministic transformation (same input → same output)
   - No random number generation needed
   - Easy to test and validate

4. **Performance:**
   - O(1) operation (simple math.round)
   - No cryptographic overhead
   - Cacheable results

**Noise Injection Disadvantages:**
1. Differential privacy requires careful calibration (ε, δ parameters)
2. Repeated queries can average out noise (composition attacks)
3. Random noise makes spatial aggregation difficult
4. Users in same location may map to different noisy points

**Conclusion:** Grid snapping provides strong, interpretable privacy with better utility for region-level analytics.

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Re-identification via dataset_id correlation | Medium | High | Use salted hash; rotate salt periodically |
| Sparse region reveals identity (rural areas) | Medium | High | Filter regions with <k users (future) |
| Time-bucket inference (commute patterns) | Low | Medium | Keep buckets coarse (4-hour windows) |
| Sensitive location leakage | Low | Critical | Comprehensive OSM tag blocklist |
| Audit log tampering | Low | High | Production: immutable log store |

---

## Testing Strategy

1. **Unit Tests:**
   - `hashUserId()` produces consistent output
   - `generalizeLocation()` rounds correctly
   - `generalizeTime()` maps hours to buckets
   - Sensitive tag filtering catches all blocklist items

2. **Integration Tests:**
   - Full pipeline: raw event → privacy-safe record
   - Consent filtering removes non-consented users
   - Sensitive events excluded from output

3. **Privacy Tests:**
   - No raw coordinates in output
   - No exact timestamps in output
   - No user identifiers reversible to original IDs
   - All consented users represented

4. **Edge Cases:**
   - Empty input data
   - All users non-consented
   - All events have sensitive tags
   - Boundary coordinates (0°, 180°, ±90°)

---

## API Documentation

### Request
```http
GET /data-request
Host: localhost:3001
```

### Response
```json
{
  "metadata": {
    "request_timestamp": "2025-11-07T10:30:00Z",
    "total_records": 150,
    "tier": "region-aggregates",
    "privacy_notice": "Data has been pseudonymized and generalized for privacy protection.",
    "consented_users": 75,
    "excluded_sensitive": 12
  },
  "records": [
    {
      "dataset_id": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "region_id": "grid_41.8_-87.6",
      "time_bucket": "morning",
      "opt_in_flag": true
    }
  ]
}
```

### Status Codes
- `200 OK`: Success
- `500 Internal Server Error`: Pipeline failure

---

## Compliance Notes

- **GDPR Article 25 (Privacy by Design):** Pseudonymization, data minimization, and purpose limitation built into pipeline
- **CCPA:** Opt-in consent mechanism; users can revoke consent
- **HIPAA Safe Harbor:** Geographic aggregation (>3-digit zip), date generalization, no identifiers listed in §164.514(b)(2)

---

**End of Design Document**
