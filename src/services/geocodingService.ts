import { MAX_SEARCH_RESULTS, OPEN_METEO_GEOCODING_URL } from '../config/constants';
import type {
  LocationItem,
  OpenMeteoGeocodingResponseDTO,
  OpenMeteoGeocodingResultDTO,
} from '../types/weather';
import { fetchJson } from './http';

function isValidCoordinate(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

export function mapGeocodingDtoToLocation(dto: OpenMeteoGeocodingResultDTO): LocationItem | null {
  if (
    typeof dto.name !== 'string' ||
    dto.name.trim().length === 0 ||
    !isValidCoordinate(dto.latitude, dto.longitude)
  ) {
    return null;
  }

  return {
    id: String(dto.id ?? `${dto.latitude.toFixed(4)},${dto.longitude.toFixed(4)}`),
    name: dto.name.trim(),
    admin1: dto.admin1?.trim() || undefined,
    country: dto.country?.trim() || dto.country_code?.trim() || 'Unknown',
    countryCode: dto.country_code?.trim()?.toUpperCase() || undefined,
    latitude: dto.latitude,
    longitude: dto.longitude,
    timezone: dto.timezone?.trim() || undefined,
  };
}

/**
 * Searches cities worldwide using the Open-Meteo Geocoding API.
 */
export async function searchLocations(
  rawQuery: string,
  signal?: AbortSignal,
): Promise<LocationItem[]> {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return [];
  }

  const params = new URLSearchParams({
    name: query,
    count: String(MAX_SEARCH_RESULTS + 4),
    language: 'en',
    format: 'json',
  });

  const response = await fetchJson<OpenMeteoGeocodingResponseDTO>(
    `${OPEN_METEO_GEOCODING_URL}?${params.toString()}`,
    { signal },
  );

  if (!Array.isArray(response.results) || response.results.length === 0) {
    return [];
  }

  const seenKeys = new Set<string>();
  const normalized: LocationItem[] = [];

  for (const rawItem of response.results) {
    const item = mapGeocodingDtoToLocation(rawItem);
    if (!item) {
      continue;
    }
    const dedupeKey = `${item.name.toLowerCase()}|${(item.admin1 ?? '').toLowerCase()}|${item.country.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);
    normalized.push(item);

    if (normalized.length >= MAX_SEARCH_RESULTS) {
      break;
    }
  }

  return normalized;
}

/**
 * Formats secondary region/country disambiguation subtitle for a location.
 */
export function formatLocationSubtitle(location: LocationItem): string {
  const parts: string[] = [];
  if (location.admin1 && location.admin1.toLowerCase() !== location.name.toLowerCase()) {
    parts.push(location.admin1);
  }
  if (location.country && location.country.toLowerCase() !== location.name.toLowerCase()) {
    parts.push(location.country);
  }
  return parts.join(', ');
}
