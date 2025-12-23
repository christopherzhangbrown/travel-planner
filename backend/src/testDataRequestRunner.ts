import { generateMockEvents, MOCK_CONSENTED_USER_IDS } from './mockData';
import { isSensitive, hashUserId, generalizeLocation, generalizeTime } from './privacyUtils';

function run() {
  const rawEvents = generateMockEvents();
  const consented = rawEvents.filter((e) => MOCK_CONSENTED_USER_IDS.has(e.user_id));
  const records = [];
  let excludedSensitive = 0;
  for (const ev of consented) {
    if (isSensitive(ev.osm_tags)) {
      excludedSensitive++;
      continue;
    }
    records.push({
      dataset_id: hashUserId(ev.user_id),
      region_id: generalizeLocation(ev.latitude, ev.longitude),
      time_bucket: generalizeTime(ev.timestamp),
      opt_in_flag: true,
    });
  }
  const resp = {
    metadata: {
      request_timestamp: new Date().toISOString(),
      total_records: records.length,
      tier: 'region-aggregates',
      privacy_notice: 'Data has been pseudonymized and generalized for privacy protection.',
      consented_users: new Set(consented.map((r) => r.user_id)).size,
      excluded_sensitive: excludedSensitive,
    },
    records,
  };
  console.log(JSON.stringify(resp, null, 2));
}

run();
