import {
  DAILY_SLICE_LENGTH,
  HOURLY_SLICE_LENGTH,
  OPEN_METEO_FORECAST_URL,
} from '../config/constants';
import {
  ApiError,
  type CurrentWeather,
  type DailyForecastItem,
  type HourlyForecastPoint,
  type LocationItem,
  type OpenMeteoForecastResponseDTO,
  type WeatherData,
} from '../types/weather';
import { findCurrentHourStartIndex } from '../utils/dateTime';
import { fetchJson } from './http';

function safeNumber(value: number | null | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function nullableNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function nullableString(value: string | null | undefined): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

/**
 * Validates and transforms raw Open-Meteo forecast JSON into strict domain models.
 * Throws `ApiError('...', 'invalid-data')` if core weather fields are missing rather
 * than fabricating synthetic weather readings.
 */
export function normalizeForecastResponse(
  dto: OpenMeteoForecastResponseDTO,
  location: LocationItem,
  fetchedAtIso = new Date().toISOString(),
): WeatherData {
  const currentDto = dto.current;
  if (
    !currentDto ||
    typeof currentDto.time !== 'string' ||
    typeof currentDto.temperature_2m !== 'number' ||
    !Number.isFinite(currentDto.temperature_2m)
  ) {
    throw new ApiError(
      `Current weather observations are unavailable for ${location.name}.`,
      'invalid-data',
    );
  }

  const hourlyTimes = dto.hourly?.time;
  const hourlyTemps = dto.hourly?.temperature_2m;
  if (
    !Array.isArray(hourlyTimes) ||
    !Array.isArray(hourlyTemps) ||
    hourlyTimes.length === 0 ||
    hourlyTemps.length === 0
  ) {
    throw new ApiError(`Hourly forecast data is unavailable for ${location.name}.`, 'invalid-data');
  }

  const dailyTimes = dto.daily?.time;
  const dailyMax = dto.daily?.temperature_2m_max;
  const dailyMin = dto.daily?.temperature_2m_min;
  if (
    !Array.isArray(dailyTimes) ||
    !Array.isArray(dailyMax) ||
    !Array.isArray(dailyMin) ||
    dailyTimes.length === 0
  ) {
    throw new ApiError(`Daily forecast data is unavailable for ${location.name}.`, 'invalid-data');
  }

  const startIndex = findCurrentHourStartIndex(hourlyTimes, currentDto.time);

  const currentHourPrecipProb = nullableNumber(dto.hourly?.precipitation_probability?.[startIndex]);
  const currentHourVisibility = nullableNumber(dto.hourly?.visibility?.[startIndex]);
  const currentHourUv = nullableNumber(dto.hourly?.uv_index?.[startIndex]);

  const current: CurrentWeather = {
    timeIso: currentDto.time,
    temperatureC: currentDto.temperature_2m,
    apparentTemperatureC: safeNumber(currentDto.apparent_temperature, currentDto.temperature_2m),
    humidityPercent: Math.min(100, Math.max(0, safeNumber(currentDto.relative_humidity_2m, 0))),
    cloudCoverPercent: Math.min(100, Math.max(0, safeNumber(currentDto.cloud_cover, 0))),
    windSpeedKmh: Math.max(0, safeNumber(currentDto.wind_speed_10m, 0)),
    windGustsKmh: nullableNumber(currentDto.wind_gusts_10m),
    windDirectionDeg: safeNumber(currentDto.wind_direction_10m, 0),
    precipitationMm: Math.max(0, safeNumber(currentDto.precipitation, 0)),
    precipitationProbability:
      currentHourPrecipProb !== null ? Math.min(100, Math.max(0, currentHourPrecipProb)) : null,
    pressureHpa: safeNumber(currentDto.surface_pressure, 1013),
    visibilityMeters: currentHourVisibility,
    uvIndex: currentHourUv,
    weatherCode: safeNumber(currentDto.weather_code, 0),
    isDay: currentDto.is_day !== 0,
  };

  const hourly: HourlyForecastPoint[] = [];
  const endIndex = Math.min(hourlyTimes.length, startIndex + HOURLY_SLICE_LENGTH);

  for (let i = startIndex; i < endIndex; i += 1) {
    const timeIso = hourlyTimes[i];
    const tempVal = hourlyTemps[i];
    if (typeof timeIso !== 'string' || typeof tempVal !== 'number' || !Number.isFinite(tempVal)) {
      continue;
    }

    hourly.push({
      timeIso,
      temperatureC: tempVal,
      precipitationProbability: Math.min(
        100,
        Math.max(0, safeNumber(dto.hourly?.precipitation_probability?.[i], 0)),
      ),
      precipitationMm: Math.max(0, safeNumber(dto.hourly?.precipitation?.[i], 0)),
      windSpeedKmh: Math.max(0, safeNumber(dto.hourly?.wind_speed_10m?.[i], 0)),
      weatherCode: safeNumber(dto.hourly?.weather_code?.[i], current.weatherCode),
      isDay: dto.hourly?.is_day?.[i] !== 0,
    });
  }

  if (hourly.length === 0) {
    throw new ApiError(
      `No valid hourly temperature readings were returned for ${location.name}.`,
      'invalid-data',
    );
  }

  const daily: DailyForecastItem[] = [];
  const dailyLimit = Math.min(dailyTimes.length, DAILY_SLICE_LENGTH);

  for (let i = 0; i < dailyLimit; i += 1) {
    const dateIso = dailyTimes[i];
    const maxVal = dailyMax[i];
    const minVal = dailyMin[i];
    if (
      typeof dateIso !== 'string' ||
      typeof maxVal !== 'number' ||
      typeof minVal !== 'number' ||
      !Number.isFinite(maxVal) ||
      !Number.isFinite(minVal)
    ) {
      continue;
    }

    daily.push({
      dateIso,
      weatherCode: safeNumber(dto.daily?.weather_code?.[i], 0),
      tempMaxC: Math.max(maxVal, minVal),
      tempMinC: Math.min(maxVal, minVal),
      sunriseIso: nullableString(dto.daily?.sunrise?.[i]),
      sunsetIso: nullableString(dto.daily?.sunset?.[i]),
      precipitationSumMm: Math.max(0, safeNumber(dto.daily?.precipitation_sum?.[i], 0)),
      precipitationProbabilityMax: Math.min(
        100,
        Math.max(0, safeNumber(dto.daily?.precipitation_probability_max?.[i], 0)),
      ),
      uvIndexMax: nullableNumber(dto.daily?.uv_index_max?.[i]),
      windSpeedMaxKmh: Math.max(0, safeNumber(dto.daily?.wind_speed_10m_max?.[i], 0)),
    });
  }

  if (daily.length === 0) {
    throw new ApiError(
      `No valid daily forecast readings were returned for ${location.name}.`,
      'invalid-data',
    );
  }

  const resolvedTimezone =
    typeof dto.timezone === 'string' && dto.timezone.length > 0
      ? dto.timezone
      : (location.timezone ?? 'UTC');

  return {
    location: {
      ...location,
      timezone: resolvedTimezone,
    },
    timezone: resolvedTimezone,
    utcOffsetSeconds: safeNumber(dto.utc_offset_seconds, 0),
    fetchedAtIso,
    current,
    hourly,
    daily,
  };
}

/**
 * Retrieves current, 24-hour, and 7-day forecast data from the Open-Meteo Weather API.
 */
export async function fetchWeatherForLocation(
  location: LocationItem,
  signal?: AbortSignal,
): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: location.latitude.toString(),
    longitude: location.longitude.toString(),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'visibility',
      'uv_index',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'precipitation_sum',
      'precipitation_probability_max',
      'uv_index_max',
      'wind_speed_10m_max',
    ].join(','),
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm',
    timezone: 'auto',
    forecast_days: '7',
  });

  const dto = await fetchJson<OpenMeteoForecastResponseDTO>(
    `${OPEN_METEO_FORECAST_URL}?${params.toString()}`,
    { signal },
  );

  return normalizeForecastResponse(dto, location);
}
