import {
  DEFAULT_ACTIVE_LOCATION,
  DEFAULT_RECENT_LOCATIONS,
  MAX_RECENT_LOCATIONS,
  STORAGE_KEY_PREFERENCES,
} from '../config/constants';
import type {
  HourlyMetric,
  LocationItem,
  TemperatureUnit,
  UserPreferences,
} from '../types/weather';

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidLocationItem(value: unknown): value is LocationItem {
  if (!isObjectRecord(value)) {
    return false;
  }
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    typeof value.country === 'string' &&
    typeof value.latitude === 'number' &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    typeof value.longitude === 'number' &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

function isValidUnit(value: unknown): value is TemperatureUnit {
  return value === 'celsius' || value === 'fahrenheit';
}

function isValidHourlyMetric(value: unknown): value is HourlyMetric {
  return value === 'temperature' || value === 'precipitation';
}

export function areSameLocations(a: LocationItem, b: LocationItem): boolean {
  if (a.id === b.id) {
    return true;
  }
  const latDiff = Math.abs(a.latitude - b.latitude);
  const lonDiff = Math.abs(a.longitude - b.longitude);
  return latDiff < 0.02 && lonDiff < 0.02;
}

/**
 * Inserts or promotes a location to the top of the recent locations list,
 * deduplicating coordinates/IDs and capping at `MAX_RECENT_LOCATIONS`.
 */
export function upsertRecentLocations(
  existing: LocationItem[],
  selected: LocationItem,
): LocationItem[] {
  const filtered = existing.filter((item) => !areSameLocations(item, selected));
  return [selected, ...filtered].slice(0, MAX_RECENT_LOCATIONS);
}

export function getDefaultPreferences(): UserPreferences {
  return {
    unit: 'celsius',
    activeLocation: { ...DEFAULT_ACTIVE_LOCATION },
    recentLocations: DEFAULT_RECENT_LOCATIONS.map((loc) => ({ ...loc })),
    hourlyMetric: 'temperature',
  };
}

/**
 * Safely loads persisted user preferences from LocalStorage, falling back
 * to clean defaults if storage is empty, unavailable, or corrupted.
 */
export function loadPreferences(storage: Storage | null = getBrowserStorage()): UserPreferences {
  const defaults = getDefaultPreferences();
  if (!storage) {
    return defaults;
  }

  try {
    const raw = storage.getItem(STORAGE_KEY_PREFERENCES);
    if (!raw) {
      return defaults;
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!isObjectRecord(parsed)) {
      return defaults;
    }

    const unit = isValidUnit(parsed.unit) ? parsed.unit : defaults.unit;
    const hourlyMetric = isValidHourlyMetric(parsed.hourlyMetric)
      ? parsed.hourlyMetric
      : defaults.hourlyMetric;
    const activeLocation = isValidLocationItem(parsed.activeLocation)
      ? parsed.activeLocation
      : defaults.activeLocation;

    let recentLocations = defaults.recentLocations;
    if (Array.isArray(parsed.recentLocations)) {
      const validRecents = parsed.recentLocations.filter(isValidLocationItem);
      recentLocations = validRecents.slice(0, MAX_RECENT_LOCATIONS);
    }

    return {
      unit,
      activeLocation,
      recentLocations,
      hourlyMetric,
    };
  } catch {
    return defaults;
  }
}

/**
 * Safely persists user preferences to LocalStorage.
 */
export function savePreferences(
  prefs: UserPreferences,
  storage: Storage | null = getBrowserStorage(),
): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY_PREFERENCES, JSON.stringify(prefs));
  } catch {
    // Ignore quota or sandboxed-storage write restrictions gracefully
  }
}

function getBrowserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}
