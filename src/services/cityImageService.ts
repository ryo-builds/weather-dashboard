import type { LocationItem } from '../types/weather';

export interface CityVisualAsset {
  imageUrl: string;
  attributionLabel: string;
  attributionUrl: string;
  description?: string;
}

interface WikiSummaryDTO {
  type?: string;
  title?: string;
  description?: string;
  thumbnail?: {
    source?: string;
    width?: number;
    height?: number;
  };
  originalimage?: {
    source?: string;
    width?: number;
    height?: number;
  };
  coordinates?: {
    lat?: number;
    lon?: number;
  };
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

const WIKI_SUMMARY_BASE = 'https://en.wikipedia.org/api/rest_v1/page/summary/';
const EXCLUDED_ASSET_PATTERN =
  /\.(svg|gif|tif|tiff)(\?|$)|flag|coat_of_arms|map|locator|seal|shield|emblem|logo|crest|blank|diagram|chart|collage_montage_icon/i;

const cityAssetCache = new Map<string, CityVisualAsset | null>();

/**
 * Computes approximate angular distance in degrees between two coordinates
 * to verify that a Wikipedia city summary actually corresponds to the selected location
 * (e.g., distinguishing London, UK from London, Ontario).
 */
export function isWithinCoordinateProximity(
  latA: number,
  lonA: number,
  latB: number,
  lonB: number,
  maxDegrees = 4.5,
): boolean {
  const dLat = latA - latB;
  const rawDLon = Math.abs(lonA - lonB);
  const dLon = rawDLon > 180 ? 360 - rawDLon : rawDLon;
  return Math.hypot(dLat, dLon) <= maxDegrees;
}

export function buildWikiCandidateTitles(location: LocationItem): string[] {
  const candidates: string[] = [];
  const name = location.name.trim();
  const admin1 = location.admin1?.trim();
  const country = location.country.trim();

  if (
    admin1 &&
    admin1.toLowerCase() !== name.toLowerCase() &&
    (location.countryCode === 'US' || location.countryCode === 'CA')
  ) {
    candidates.push(`${name}, ${admin1}`);
  }

  candidates.push(name);

  if (admin1 && admin1.toLowerCase() !== name.toLowerCase()) {
    const withAdmin = `${name}, ${admin1}`;
    if (!candidates.includes(withAdmin)) {
      candidates.push(withAdmin);
    }
  }

  if (country && country.toLowerCase() !== name.toLowerCase() && country !== 'Unknown') {
    candidates.push(`${name}, ${country}`);
  }

  return candidates.slice(0, 3);
}

export function extractValidCityAsset(
  dto: WikiSummaryDTO,
  location: LocationItem,
): CityVisualAsset | null {
  if (!dto || dto.type !== 'standard') {
    return null;
  }

  // Must include geographic coordinates matching the target location so we never misattribute another city's photo
  if (
    typeof dto.coordinates?.lat !== 'number' ||
    typeof dto.coordinates?.lon !== 'number' ||
    !isWithinCoordinateProximity(
      dto.coordinates.lat,
      dto.coordinates.lon,
      location.latitude,
      location.longitude,
    )
  ) {
    return null;
  }

  const candidateImg =
    dto.originalimage &&
    typeof dto.originalimage.width === 'number' &&
    dto.originalimage.width <= 2560
      ? dto.originalimage
      : dto.thumbnail;

  let source = candidateImg?.source ?? dto.thumbnail?.source;
  const width = candidateImg?.width ?? dto.thumbnail?.width ?? 0;
  const height = candidateImg?.height ?? dto.thumbnail?.height ?? 0;

  if (!source || width < 360 || height < 200) {
    return null;
  }

  if (width / height < 0.85) {
    return null;
  }

  if (EXCLUDED_ASSET_PATTERN.test(source)) {
    return null;
  }

  // Upgrade small Wikimedia thumb widths (e.g., 320px) to crisp 1280px when larger original exists
  if (
    dto.thumbnail?.source === source &&
    (dto.originalimage?.width ?? 0) >= 1280 &&
    /\/\d+px-/.test(source)
  ) {
    source = source.replace(/\/\d+px-/, '/1280px-');
  }

  const pageUrl =
    dto.content_urls?.desktop?.page ??
    `https://en.wikipedia.org/wiki/${encodeURIComponent(dto.title ?? location.name)}`;

  return {
    imageUrl: source,
    attributionLabel: `${dto.title ?? location.name} · Wikimedia`,
    attributionUrl: pageUrl,
    description: dto.description?.trim() || undefined,
  };
}

/**
 * Resolves a verified, coordinate-matched real photograph for a city via Wikipedia's REST API.
 * Returns `null` cleanly when offline, unavailable, or when no verified photo matches.
 */
export async function fetchCityVisualAsset(
  location: LocationItem,
  signal?: AbortSignal,
): Promise<CityVisualAsset | null> {
  if (location.id.startsWith('geo:')) {
    return null;
  }

  const cacheKey = `${location.id}:${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  if (cityAssetCache.has(cacheKey)) {
    return cityAssetCache.get(cacheKey) ?? null;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  const candidates = buildWikiCandidateTitles(location);

  for (const title of candidates) {
    if (signal?.aborted) {
      return null;
    }

    try {
      const encoded = encodeURIComponent(title.replace(/\s+/g, '_'));
      const response = await fetch(`${WIKI_SUMMARY_BASE}${encoded}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      });

      if (!response.ok) {
        continue;
      }

      const dto = (await response.json()) as WikiSummaryDTO;
      const asset = extractValidCityAsset(dto, location);
      if (asset) {
        cityAssetCache.set(cacheKey, asset);
        return asset;
      }
    } catch {
      if (signal?.aborted) {
        return null;
      }
    }
  }

  cityAssetCache.set(cacheKey, null);
  return null;
}

export function clearCityAssetCache(): void {
  cityAssetCache.clear();
}
