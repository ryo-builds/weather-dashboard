import { afterEach, describe, expect, it, vi } from 'vitest';
import { DailyForecast } from '../src/components/DailyForecast';
import { HeroCanvas } from '../src/components/HeroCanvas';
import { SearchPanel } from '../src/components/SearchPanel';
import { StatusBanner } from '../src/components/StatusBanner';
import { WeatherDetails } from '../src/components/WeatherDetails';
import { clearCityAssetCache } from '../src/services/cityImageService';
import { WeatherStore } from '../src/state/store';
import type { OpenMeteoForecastResponseDTO } from '../src/types/weather';
import { formatHeroTemperature } from '../src/utils/units';

function createForecastPayload(
  tempC: number,
  timezone: string,
  weatherCode = 61,
  isDay = 1,
): OpenMeteoForecastResponseDTO {
  const hourlyTimes = Array.from({ length: 30 }, (_, idx) => {
    const day = idx < 24 ? '29' : '30';
    const hour = (idx % 24).toString().padStart(2, '0');
    return `2026-11-${day}T${hour}:00`;
  });

  return {
    timezone,
    utc_offset_seconds: 0,
    current: {
      time: '2026-11-29T06:09',
      temperature_2m: tempC,
      apparent_temperature: tempC - 2,
      relative_humidity_2m: 62,
      cloud_cover: 86,
      wind_speed_10m: 8,
      wind_gusts_10m: 16,
      wind_direction_10m: 225,
      precipitation: 8,
      surface_pressure: 1012,
      weather_code: weatherCode,
      is_day: isDay,
    },
    hourly: {
      time: hourlyTimes,
      temperature_2m: hourlyTimes.map((_, i) => tempC + (i % 4)),
      precipitation_probability: hourlyTimes.map((_, i) => (i === 6 ? 85 : (i * 10) % 100)),
      precipitation: hourlyTimes.map(() => 0.8),
      weather_code: hourlyTimes.map(() => weatherCode),
      wind_speed_10m: hourlyTimes.map(() => 8),
      visibility: hourlyTimes.map(() => 10_000),
      uv_index: hourlyTimes.map(() => 2.4),
      is_day: hourlyTimes.map(() => isDay),
    },
    daily: {
      time: [
        '2026-11-29',
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
      ],
      weather_code: [weatherCode, 3, 2, 0, 45, 80, 1],
      temperature_2m_max: [
        tempC + 3,
        tempC + 2,
        tempC + 4,
        tempC + 5,
        tempC + 1,
        tempC + 2,
        tempC + 3,
      ],
      temperature_2m_min: [
        tempC - 3,
        tempC - 4,
        tempC - 2,
        tempC - 1,
        tempC - 5,
        tempC - 3,
        tempC - 2,
      ],
      sunrise: [
        '2026-11-29T07:41',
        '2026-11-30T07:42',
        '2026-12-01T07:44',
        '2026-12-02T07:45',
        '2026-12-03T07:46',
        '2026-12-04T07:48',
        '2026-12-05T07:49',
      ],
      sunset: [
        '2026-11-29T15:56',
        '2026-11-30T15:55',
        '2026-12-01T15:54',
        '2026-12-02T15:53',
        '2026-12-03T15:53',
        '2026-12-04T15:52',
        '2026-12-05T15:52',
      ],
      precipitation_sum: [8, 2, 0, 0, 1, 6, 0],
      precipitation_probability_max: [85, 40, 10, 0, 25, 70, 5],
      uv_index_max: [2.4, 2, 3, 4, 1, 2, 3],
      wind_speed_10m_max: [16, 14, 12, 10, 9, 20, 11],
    },
  };
}

function mountDashboardDom(): {
  root: HTMLElement;
  store: WeatherStore;
  destroy: () => void;
} {
  const root = document.createElement('div');
  const store = new WeatherStore();

  const searchPanel = new SearchPanel({
    onQueryChange: (q) => store.updateSearchQuery(q),
    onSubmitSearch: (selectFirst) => {
      void store.submitSearch(selectFirst);
    },
    onClearSearch: () => store.clearSearch(),
    onSetSearchOpen: (open) => store.setSearchOpen(open),
    onMoveHighlight: (delta) => store.moveSearchHighlight(delta),
    onSelectLocation: (loc) => {
      void store.selectLocation(loc);
    },
    onRemoveRecent: (id) => store.removeRecentLocation(id),
    onUnitSelect: (unit) => store.setUnit(unit),
    onLocateClick: () => store.useBrowserGeolocation(),
    onRefreshClick: () => {
      void store.retryWeather();
    },
  });

  const statusBanner = new StatusBanner({
    onRetry: () => {
      void store.retryWeather();
    },
  });

  const heroCanvas = new HeroCanvas({
    onRetryClick: () => {
      void store.retryWeather();
    },
  });

  const weatherDetails = new WeatherDetails();
  const dailyForecast = new DailyForecast();

  root.append(
    searchPanel.element,
    statusBanner.element,
    heroCanvas.element,
    weatherDetails.element,
    dailyForecast.element,
  );
  document.body.append(root);

  const sync = (): void => {
    const state = store.getState();
    searchPanel.update(state);
    statusBanner.update(state);
    heroCanvas.update(state);
    weatherDetails.update(state);
    dailyForecast.update(state);
  };

  const unsubscribe = store.subscribe(sync);
  sync();

  return {
    root,
    store,
    destroy: () => {
      unsubscribe();
      searchPanel.destroy();
      heroCanvas.destroy();
      store.destroy();
      root.remove();
    },
  };
}

describe('Full DOM Component, Metrics & State Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearCityAssetCache();
    window.localStorage.clear();
    document.body.replaceChildren();
  });

  it('displays all 8 priority metrics, activity-only recents, city search, unit conversion, and persistence', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.includes('en.wikipedia.org/api/rest_v1/page/summary/Tokyo')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              type: 'standard',
              title: 'Tokyo',
              description: 'Capital and largest city of Japan',
              coordinates: { lat: 35.6895, lon: 139.6917 },
              thumbnail: {
                source: 'https://upload.wikimedia.org/wikipedia/commons/tokyo_skyline.jpg',
                width: 960,
                height: 600,
              },
              content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Tokyo' } },
            }),
            { status: 200 },
          ),
        );
      }

      if (url.includes('en.wikipedia.org')) {
        return Promise.resolve(new Response('{}', { status: 404 }));
      }

      if (url.includes('geocoding-api.open-meteo.com')) {
        if (url.includes('zzzznonexistentcity999')) {
          return Promise.resolve(
            new Response(JSON.stringify({ generationtime_ms: 0.2 }), { status: 200 }),
          );
        }
        if (url.includes('Tokyo')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                results: [
                  {
                    id: 1850147,
                    name: 'Tokyo',
                    admin1: 'Tokyo',
                    country: 'Japan',
                    country_code: 'JP',
                    latitude: 35.6895,
                    longitude: 139.6917,
                    timezone: 'Asia/Tokyo',
                  },
                ],
              }),
              { status: 200 },
            ),
          );
        }
      }

      if (url.includes('latitude=35.6895')) {
        return Promise.resolve(
          new Response(JSON.stringify(createForecastPayload(17, 'Asia/Tokyo', 0, 1)), {
            status: 200,
          }),
        );
      }

      return Promise.resolve(
        new Response(JSON.stringify(createForecastPayload(8, 'Europe/London', 61, 1)), {
          status: 200,
        }),
      );
    });

    const app1 = mountDashboardDom();
    expect(app1.store.getState().recentLocations).toEqual([]);

    await app1.store.initialize();

    expect(app1.store.getState().status).toBe('ready');
    expect(document.documentElement.dataset.atmosphere).toBe('rain');
    expect(app1.root.querySelector('.hero-temperature')?.textContent).toBe('08°');
    expect(app1.root.querySelector('.hero-location-title')?.textContent).toBe('London');
    expect(app1.root.querySelector('.hero-condition-label')?.textContent).toBe('Rainy');
    expect(app1.root.querySelector('.hero-feels-line')?.textContent).toContain('Feels like 6°');
    expect(app1.root.querySelector('.hero-summary-strip')?.textContent).toContain('Precip 85%');
    expect(app1.root.querySelector('.hero-summary-strip')?.textContent).toContain('Sunrise 07:41');
    expect(app1.root.querySelector('.hero-summary-strip')?.textContent).toContain('Sunset 15:56');

    const metricValues = Array.from(app1.root.querySelectorAll('.details-row__value')).map(
      (el) => el.textContent,
    );
    expect(metricValues).toEqual(['62%', '8km/h', '2.4', '10 km', '1012 hPa', '07:41 / 15:56']);
    expect(app1.root.querySelectorAll('.daily-row')).toHaveLength(7);

    // Invalid search feedback & reset
    app1.store.updateSearchQuery('zzzznonexistentcity999');
    await app1.store.submitSearch(false);
    expect(app1.root.querySelector('.search-feedback__text')?.textContent).toContain(
      'No locations found matching "zzzznonexistentcity999"',
    );
    app1.root.querySelector<HTMLButtonElement>('.text-link-btn')?.click();
    expect(app1.store.getState().searchStatus).toBe('idle');

    // Search "Tokyo" and select
    app1.store.updateSearchQuery('Tokyo');
    await app1.store.submitSearch(false);
    const resultBtn = app1.root.querySelector<HTMLButtonElement>(
      '.location-list--results .location-item-btn',
    );
    expect(resultBtn?.textContent).toContain('Tokyo');
    expect(resultBtn?.textContent).toContain('Japan');

    const tokyoLoc = app1.store.getState().searchResults[0];
    expect(tokyoLoc).toBeDefined();
    if (tokyoLoc) {
      await app1.store.selectLocation(tokyoLoc);
    }

    expect(document.documentElement.dataset.atmosphere).toBe('clear-day');
    expect(app1.root.querySelector('.hero-location-title')?.textContent).toBe('Tokyo');
    expect(app1.root.querySelector('.hero-temperature')?.textContent).toBe('17°');
    expect(app1.store.getState().recentLocations.map((r) => r.name)).toEqual(['Tokyo']);

    // Switch to Fahrenheit and verify consistent conversion (temp, wind, visibility)
    const unitButtons = app1.root.querySelectorAll<HTMLButtonElement>('.unit-btn');
    unitButtons[1]?.click();

    expect(app1.store.getState().unit).toBe('fahrenheit');
    expect(app1.root.querySelector('.hero-temperature')?.textContent).toBe(
      formatHeroTemperature(17, 'fahrenheit'),
    );
    const metricValuesF = Array.from(app1.root.querySelectorAll('.details-row__value')).map(
      (el) => el.textContent,
    );
    expect(metricValuesF[1]).toBe('5mph');
    expect(metricValuesF[3]).toBe('6.2 mi');

    app1.destroy();

    // Simulated reload restores Tokyo, Fahrenheit, and recent locations
    const app2 = mountDashboardDom();
    expect(app2.store.getState().activeLocation.name).toBe('Tokyo');
    expect(app2.store.getState().unit).toBe('fahrenheit');
    expect(app2.store.getState().recentLocations.map((r) => r.name)).toEqual(['Tokyo']);
    app2.destroy();
  });

  it('renders honest error state without fabricated numbers on API failure and recovers on Retry', async () => {
    let shouldFail = true;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('en.wikipedia.org')) {
        return Promise.resolve(new Response('{}', { status: 404 }));
      }
      if (shouldFail) {
        return Promise.resolve(new Response('Service Unavailable', { status: 503 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify(createForecastPayload(11, 'Europe/London')), { status: 200 }),
      );
    });

    const app = mountDashboardDom();
    await app.store.initialize();

    expect(app.store.getState().status).toBe('error');
    expect(app.root.querySelector('.hero-temperature')).toBeNull();
    expect(app.root.querySelector('.hero-error-state__msg')?.textContent).toContain('503');

    shouldFail = false;
    await app.store.retryWeather();

    expect(app.store.getState().status).toBe('ready');
    expect(app.root.querySelector('.hero-temperature')?.textContent).toBe('11°');

    app.destroy();
  });
});
