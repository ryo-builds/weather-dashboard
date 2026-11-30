import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatLocationSubtitle,
  mapGeocodingDtoToLocation,
  searchLocations,
} from '../src/services/geocodingService';
import {
  getDefaultPreferences,
  loadPreferences,
  savePreferences,
  upsertRecentLocations,
} from '../src/services/storageService';
import { WeatherStore } from '../src/state/store';
import type { LocationItem } from '../src/types/weather';

describe('geocodingService & storageService & race-condition protection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('maps valid geocoding DTOs and filters invalid coordinates', () => {
    const valid = mapGeocodingDtoToLocation({
      id: 1850147,
      name: 'Tokyo',
      admin1: 'Tokyo',
      country: 'Japan',
      country_code: 'jp',
      latitude: 35.6895,
      longitude: 139.6917,
      timezone: 'Asia/Tokyo',
    });

    expect(valid).toEqual({
      id: '1850147',
      name: 'Tokyo',
      admin1: 'Tokyo',
      country: 'Japan',
      countryCode: 'JP',
      latitude: 35.6895,
      longitude: 139.6917,
      timezone: 'Asia/Tokyo',
    });
    expect(valid ? formatLocationSubtitle(valid) : '').toBe('Japan');

    const invalid = mapGeocodingDtoToLocation({
      id: 1,
      name: '',
      latitude: 999,
      longitude: 0,
    });
    expect(invalid).toBeNull();
  });

  it('returns empty array without network call for 1-character queries and handles missing results array', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const shortRes = await searchLocations('a');
    expect(shortRes).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ generationtime_ms: 0.3 }), { status: 200 }),
    );
    const emptyRes = await searchLocations('zzzznonexistentcity');
    expect(emptyRes).toEqual([]);
  });

  it('persists and restores preferences, deduplicating recent cities and recovering from corrupt JSON', () => {
    const prefs = getDefaultPreferences();
    const tokyo: LocationItem = {
      id: '1850147',
      name: 'Tokyo',
      country: 'Japan',
      countryCode: 'JP',
      latitude: 35.6895,
      longitude: 139.6917,
    };

    const updatedRecents = upsertRecentLocations(prefs.recentLocations, tokyo);
    expect(updatedRecents[0]?.name).toBe('Tokyo');
    // Re-selecting Tokyo keeps a single deduplicated entry at index 0
    const deduped = upsertRecentLocations(updatedRecents, tokyo);
    expect(deduped.filter((item) => item.name === 'Tokyo')).toHaveLength(1);

    savePreferences({
      unit: 'fahrenheit',
      activeLocation: tokyo,
      recentLocations: deduped,
      hourlyMetric: 'precipitation',
    });

    const restored = loadPreferences();
    expect(restored.unit).toBe('fahrenheit');
    expect(restored.activeLocation.name).toBe('Tokyo');
    expect(restored.hourlyMetric).toBe('precipitation');

    // Corrupt storage falls back cleanly to defaults
    window.localStorage.setItem('the_weather_dashboard_prefs_v1', '{broken-json');
    const fallback = loadPreferences();
    expect(fallback.unit).toBe('celsius');
    expect(fallback.activeLocation.name).toBe('London');
  });

  it('prevents outdated search responses from overwriting newer search results', async () => {
    let resolveSlowFirstSearch!: (value: Response) => void;
    const slowFirstPromise = new Promise<Response>((resolve) => {
      resolveSlowFirstSearch = resolve;
    });

    const fetchStub = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('name=Par')) {
        return slowFirstPromise;
      }
      if (url.includes('name=Tokyo')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              results: [
                {
                  id: 1850147,
                  name: 'Tokyo',
                  country: 'Japan',
                  country_code: 'JP',
                  latitude: 35.6895,
                  longitude: 139.6917,
                },
              ],
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected URL ${url}`));
    });

    const store = new WeatherStore();

    // Trigger query 1 ("Par") via submitSearch
    store.updateSearchQuery('Par');
    const firstSubmission = store.submitSearch(false);

    // Immediately supersede with query 2 ("Tokyo") before query 1 resolves
    store.updateSearchQuery('Tokyo');
    await store.submitSearch(false);

    expect(store.getState().searchResults[0]?.name).toBe('Tokyo');

    // Now let stale query 1 ("Par") resolve late
    resolveSlowFirstSearch(
      new Response(
        JSON.stringify({
          results: [
            {
              id: 2988507,
              name: 'Paris',
              country: 'France',
              country_code: 'FR',
              latitude: 48.8534,
              longitude: 2.3488,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    await firstSubmission;

    // State MUST still show Tokyo, never overwritten by stale Paris response
    expect(store.getState().searchResults[0]?.name).toBe('Tokyo');
    expect(fetchStub).toHaveBeenCalledTimes(2);

    store.destroy();
  });
});
