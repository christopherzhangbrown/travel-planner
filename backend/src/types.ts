export interface RawUserEvent {
  user_id: string;
  event_type: 'trip_start' | 'trip_end' | 'saved_pin';
  latitude: number;
  longitude: number;
  timestamp: Date;
  osm_tags?: string[];
}

export interface PrivacySafeRecord {
  dataset_id: string;
  region_id: string;
  location_category?: string;
  time_bucket: string;
  opt_in_flag: boolean;
}
