import type { WeatherConditionDescriptor } from '../types/weather';

/**
 * Maps WMO 4677 weather interpretation codes returned by Open-Meteo
 * into human-readable descriptions, Lucide icon identifiers, and atmospheric themes.
 */
export function describeWeatherCode(code: number, isDay = true): WeatherConditionDescriptor {
  switch (code) {
    case 0:
      return {
        code,
        label: isDay ? 'Clear sky' : 'Clear night',
        shortLabel: 'Clear',
        icon: isDay ? 'sun' : 'moon',
        mood: isDay ? 'clear-day' : 'clear-night',
      };
    case 1:
      return {
        code,
        label: 'Mainly clear',
        shortLabel: 'Mostly Clear',
        icon: isDay ? 'cloud-sun' : 'cloud-moon',
        mood: isDay ? 'clear-day' : 'clear-night',
      };
    case 2:
      return {
        code,
        label: 'Partly cloudy',
        shortLabel: 'Partly Cloudy',
        icon: isDay ? 'cloud-sun' : 'cloud-moon',
        mood: 'cloudy',
      };
    case 3:
      return {
        code,
        label: 'Overcast',
        shortLabel: 'Cloudy',
        icon: 'cloud',
        mood: 'cloudy',
      };
    case 45:
    case 48:
      return {
        code,
        label: code === 48 ? 'Depositing rime fog' : 'Foggy',
        shortLabel: 'Misty',
        icon: 'cloud-fog',
        mood: 'fog',
      };
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return {
        code,
        label: code >= 56 ? 'Freezing drizzle' : 'Light drizzle',
        shortLabel: 'Drizzle',
        icon: 'cloud-drizzle',
        mood: 'rain',
      };
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return {
        code,
        label:
          code === 65 || code === 82
            ? 'Heavy rain'
            : code === 63 || code === 81
              ? 'Moderate rain'
              : 'Rain showers',
        shortLabel: 'Rainy',
        icon: 'cloud-rain',
        mood: 'rain',
      };
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return {
        code,
        label: code === 75 || code === 86 ? 'Heavy snowfall' : 'Snowfall',
        shortLabel: 'Snowy',
        icon: 'cloud-snow',
        mood: 'snow',
      };
    case 95:
    case 96:
    case 99:
      return {
        code,
        label: code >= 96 ? 'Thunderstorm with hail' : 'Thunderstorm',
        shortLabel: 'Stormy',
        icon: 'cloud-lightning',
        mood: 'storm',
      };
    default:
      return {
        code,
        label: 'Variable clouds',
        shortLabel: 'Cloudy',
        icon: 'cloud',
        mood: 'cloudy',
      };
  }
}
