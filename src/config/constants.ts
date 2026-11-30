import type { LocationItem } from '../types/weather';

export const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const REVERSE_GEOCODE_FALLBACK_NAME = 'Current Location';

export const REQUEST_TIMEOUT_MS = 10_000;
export const SEARCH_DEBOUNCE_MS = 260;
export const MAX_SEARCH_RESULTS = 6;
export const MAX_RECENT_LOCATIONS = 6;
export const HOURLY_SLICE_LENGTH = 24;
export const DAILY_SLICE_LENGTH = 7;

export const STORAGE_KEY_PREFERENCES = 'the_weather_dashboard_prefs_v1';

/**
 * Default active city matching the primary design reference ("London").
 */
export const DEFAULT_ACTIVE_LOCATION: LocationItem = {
  id: '2643743',
  name: 'London',
  admin1: 'England',
  country: 'United Kingdom',
  countryCode: 'GB',
  latitude: 51.5085,
  longitude: -0.1257,
  timezone: 'Europe/London',
};

/**
 * Recent locations start empty and are populated strictly from actual user activity
 * (no arbitrary hardcoded recent cities).
 */
export const DEFAULT_RECENT_LOCATIONS: LocationItem[] = [];
