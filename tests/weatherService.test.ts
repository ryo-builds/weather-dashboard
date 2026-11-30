import { describe, expect, it } from 'vitest';
import { DEFAULT_ACTIVE_LOCATION } from '../src/config/constants';
import { normalizeForecastResponse } from '../src/services/weatherService';
import { ApiError, type OpenMeteoForecastResponseDTO } from '../src/types/weather';

function buildValidForecastDto(): OpenMeteoForecastResponseDTO {
  const hourlyTimes = Array.from({ length: 36 }, (_, idx) => {
    const day = idx < 24 ? '29' : '30';
    const hour = (idx % 24).toString().padStart(2, '0');
    return `2026-11-${day}T${hour}:00`;
  });

  return {
    timezone: 'Europe/London',
    utc_offset_seconds: 0,
    current: {
      time: '2026-11-29T08:15',
      temperature_2m: 8.2,
      apparent_temperature: 6.1,
      relative_humidity_2m: 62,
      cloud_cover: 86,
      wind_speed_10m: 8.4,
      wind_direction_10m: 220,
      precipitation: 8,
      surface_pressure: 1011,
      weather_code: 61,
      is_day: 1,
    },
    hourly: {
      time: hourlyTimes,
      temperature_2m: hourlyTimes.map((_, i) => 7 + (i % 6)),
      precipitation_probability: hourlyTimes.map((_, i) => (i * 5) % 100),
      precipitation: hourlyTimes.map(() => 0.5),
      weather_code: hourlyTimes.map(() => 61),
      wind_speed_10m: hourlyTimes.map(() => 10),
      is_day: hourlyTimes.map((_, i) => (i % 24 >= 7 && i % 24 <= 17 ? 1 : 0)),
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
      weather_code: [61, 3, 2, 0, 45, 80, 1],
      temperature_2m_max: [11, 10, 9, 12, 8, 10, 11],
      temperature_2m_min: [5, 4, 3, 4, 2, 5, 4],
      precipitation_sum: [8, 1.2, 0, 0, 0.4, 5.1, 0],
      precipitation_probability_max: [85, 40, 10, 0, 20, 75, 5],
      uv_index_max: [2, 2, 3, 3, 1, 2, 3],
      wind_speed_10m_max: [18, 14, 12, 10, 9, 22, 11],
    },
  };
}

describe('weatherService normalization', () => {
  it('normalizes Open-Meteo DTO and slices 24 hours starting at city local hour', () => {
    const dto = buildValidForecastDto();
    const result = normalizeForecastResponse(dto, DEFAULT_ACTIVE_LOCATION);

    expect(result.timezone).toBe('Europe/London');
    expect(result.current.temperatureC).toBe(8.2);
    expect(result.current.cloudCoverPercent).toBe(86);
    expect(result.current.humidityPercent).toBe(62);
    expect(result.hourly).toHaveLength(24);
    expect(result.hourly[0]?.timeIso).toBe('2026-11-29T08:00');
    expect(result.daily).toHaveLength(7);
  });

  it('throws ApiError(invalid-data) instead of fabricating values when current weather is missing', () => {
    const brokenDto: OpenMeteoForecastResponseDTO = {
      ...buildValidForecastDto(),
      current: {
        time: '2026-11-29T08:15',
        temperature_2m: null,
      },
    };

    expect(() => normalizeForecastResponse(brokenDto, DEFAULT_ACTIVE_LOCATION)).toThrowError(
      ApiError,
    );
  });

  it('throws ApiError(invalid-data) when hourly or daily arrays are empty', () => {
    const emptyHourly: OpenMeteoForecastResponseDTO = {
      ...buildValidForecastDto(),
      hourly: { time: [], temperature_2m: [] },
    };

    expect(() => normalizeForecastResponse(emptyHourly, DEFAULT_ACTIVE_LOCATION)).toThrowError(
      /Hourly forecast data is unavailable/,
    );
  });
});
