export type TemperatureUnit = 'celsius' | 'fahrenheit';

export type HourlyMetric = 'temperature' | 'precipitation';

export type WeatherMood =
  'rain' | 'storm' | 'cloudy' | 'fog' | 'snow' | 'clear-day' | 'clear-night';

export type WeatherIconName =
  | 'sun'
  | 'moon'
  | 'cloud-sun'
  | 'cloud-moon'
  | 'cloud'
  | 'cloud-fog'
  | 'cloud-drizzle'
  | 'cloud-rain'
  | 'cloud-snow'
  | 'cloud-lightning';

export interface LocationItem {
  id: string;
  name: string;
  admin1?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface CurrentWeather {
  timeIso: string;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPercent: number;
  cloudCoverPercent: number;
  windSpeedKmh: number;
  windGustsKmh: number | null;
  windDirectionDeg: number;
  precipitationMm: number;
  precipitationProbability: number | null;
  pressureHpa: number;
  visibilityMeters: number | null;
  uvIndex: number | null;
  weatherCode: number;
  isDay: boolean;
}

export interface HourlyForecastPoint {
  timeIso: string;
  temperatureC: number;
  precipitationProbability: number;
  precipitationMm: number;
  windSpeedKmh: number;
  weatherCode: number;
  isDay: boolean;
}

export interface DailyForecastItem {
  dateIso: string;
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  sunriseIso: string | null;
  sunsetIso: string | null;
  precipitationSumMm: number;
  precipitationProbabilityMax: number;
  uvIndexMax: number | null;
  windSpeedMaxKmh: number;
}

export interface WeatherData {
  location: LocationItem;
  timezone: string;
  utcOffsetSeconds: number;
  fetchedAtIso: string;
  current: CurrentWeather;
  hourly: HourlyForecastPoint[];
  daily: DailyForecastItem[];
}

export interface WeatherConditionDescriptor {
  code: number;
  label: string;
  shortLabel: string;
  icon: WeatherIconName;
  mood: WeatherMood;
}

export type ApiErrorKind = 'network' | 'offline' | 'timeout' | 'http' | 'invalid-data' | 'aborted';

export class ApiError extends Error {
  public readonly kind: ApiErrorKind;
  public readonly statusCode?: number;

  public constructor(message: string, kind: ApiErrorKind, statusCode?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.statusCode = statusCode;
  }
}

export type AppStatus = 'idle' | 'loading' | 'ready' | 'error';

export type SearchStatus = 'idle' | 'searching' | 'results' | 'empty' | 'error';

export interface UserPreferences {
  unit: TemperatureUnit;
  activeLocation: LocationItem;
  recentLocations: LocationItem[];
  hourlyMetric: HourlyMetric;
}

export interface CityPhotoMetadata {
  imageUrl: string;
  attributionLabel: string;
  attributionUrl: string;
  description?: string;
}

export interface AppState {
  status: AppStatus;
  weather: WeatherData | null;
  cityAsset: CityPhotoMetadata | null;
  errorMessage: string | null;
  errorKind: ApiErrorKind | null;
  isOffline: boolean;
  unit: TemperatureUnit;
  hourlyMetric: HourlyMetric;
  activeLocation: LocationItem;
  recentLocations: LocationItem[];
  searchQuery: string;
  searchStatus: SearchStatus;
  searchResults: LocationItem[];
  searchErrorMessage: string | null;
  highlightedResultIndex: number;
  isSearchOpen: boolean;
  isLocatingUser: boolean;
}

/* Open-Meteo Raw DTOs */

export interface OpenMeteoGeocodingResultDTO {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  feature_code?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
  timezone?: string;
  population?: number;
}

export interface OpenMeteoGeocodingResponseDTO {
  results?: OpenMeteoGeocodingResultDTO[];
  generationtime_ms?: number;
}

export interface OpenMeteoForecastResponseDTO {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  utc_offset_seconds?: number;
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    apparent_temperature?: number | null;
    is_day?: number | null;
    precipitation?: number | null;
    weather_code?: number | null;
    cloud_cover?: number | null;
    surface_pressure?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
    wind_gusts_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    precipitation_probability?: Array<number | null>;
    precipitation?: Array<number | null>;
    weather_code?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    visibility?: Array<number | null>;
    uv_index?: Array<number | null>;
    is_day?: Array<number | null>;
  };
  daily?: {
    time?: string[];
    weather_code?: Array<number | null>;
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
    sunrise?: Array<string | null>;
    sunset?: Array<string | null>;
    precipitation_sum?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
    uv_index_max?: Array<number | null>;
    wind_speed_10m_max?: Array<number | null>;
  };
}
