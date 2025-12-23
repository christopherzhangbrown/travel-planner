import { Express } from 'express';
import { generateMockEvents, MOCK_CONSENTED_USER_IDS } from './mockData';
import { hashUserId, generalizeLocation, generalizeTime, isSensitive } from './privacyUtils';
import { PrivacySafeRecord, RawUserEvent } from './types';

export function registerDataRequestHandler(app: Express) {
  app.get('/data-request', (_req, res) => {
    try {
      const rawEvents: RawUserEvent[] = generateMockEvents();

      // Filter by consent (mocked)
      const consented = rawEvents.filter((e) => MOCK_CONSENTED_USER_IDS.has(e.user_id));

      // Transform and filter sensitive
      const records: PrivacySafeRecord[] = [];
      let excludedSensitive = 0;

      for (const ev of consented) {
        if (isSensitive(ev.osm_tags)) {
          excludedSensitive++;
          continue;
        }
        const dataset_id = hashUserId(ev.user_id);
        const region_id = generalizeLocation(ev.latitude, ev.longitude);
        const time_bucket = generalizeTime(ev.timestamp);
        const rec: PrivacySafeRecord = {
          dataset_id,
          region_id,
          time_bucket,
          opt_in_flag: true,
        };
        records.push(rec);
      }

      // Audit log to console (MVP)
      const log = {
        timestamp: new Date().toISOString(),
        endpoint: '/data-request',
        tier_requested: 'region-aggregates',
        filters_applied: { consented_only: true, sensitive_filter: true },
        records_returned: records.length,
        consented_users_count: new Set(consented.map((r) => r.user_id)).size,
        excluded_sensitive_count: excludedSensitive,
      };
      console.log('DATA-REQUEST-AUDIT:', JSON.stringify(log));

      const response = {
        metadata: {
          request_timestamp: new Date().toISOString(),
          total_records: records.length,
          tier: 'region-aggregates',
          privacy_notice: 'Data has been pseudonymized and generalized for privacy protection.',
          consented_users: log.consented_users_count,
          excluded_sensitive: excludedSensitive,
        },
        records,
      };

      res.json(response);
    } catch (err) {
      console.error('Error in /data-request', err);
      res.status(500).json({ error: 'Pipeline failure' });
    }
  });
}
