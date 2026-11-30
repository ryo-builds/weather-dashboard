import type { TemperatureUnit } from '../types/weather';

/**
 * Converts Celsius to Fahrenheit with full floating-point precision.
 */
export function celsiusToFahrenheit(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

/**
 * Converts Fahrenheit to Celsius with full floating-point precision.
 */
export function fahrenheitToCelsius(fahrenheit: number): number {
  return ((fahrenheit - 32) * 5) / 9;
}

/**
 * Converts a canonical Celsius value into the target display unit and rounds to integer.
 */
export function convertTemperature(celsius: number, unit: TemperatureUnit): number {
  if (!Number.isFinite(celsius)) {
    return 0;
  }
  const raw = unit === 'fahrenheit' ? celsiusToFahrenheit(celsius) : celsius;
  const rounded = Math.round(raw);
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Formats the primary hero temperature matching the design language ("08°", "24°", "-03°").
 * Single-digit non-negative values are zero-padded to two digits just like "08°" in the reference.
 */
export function formatHeroTemperature(celsius: number, unit: TemperatureUnit): string {
  const value = convertTemperature(celsius, unit);
  const absPadded = Math.abs(value).toString().padStart(2, '0');
  const prefix = value < 0 ? '-' : '';
  return `${prefix}${absPadded}°`;
}

/**
 * Formats compact temperatures for lists, chart labels, and details ("8°", "24°", "-3°").
 */
export function formatTemperature(
  celsius: number,
  unit: TemperatureUnit,
  includeUnitSymbol = false,
): string {
  const value = convertTemperature(celsius, unit);
  const suffix = includeUnitSymbol ? (unit === 'fahrenheit' ? '°F' : '°C') : '°';
  return `${value}${suffix}`;
}

/**
 * Formats wind speed consistently with the selected unit system:
 * Celsius -> km/h ("8km/h"), Fahrenheit -> mph ("5mph").
 */
export function formatWindSpeed(kmh: number, unit: TemperatureUnit): string {
  if (!Number.isFinite(kmh) || kmh < 0) {
    return unit === 'fahrenheit' ? '0mph' : '0km/h';
  }
  if (unit === 'fahrenheit') {
    const mph = Math.round(kmh * 0.621371);
    return `${mph}mph`;
  }
  return `${Math.round(kmh)}km/h`;
}

/**
 * Converts compass degrees (0–360) into an 8-point cardinal direction.
 */
export function formatWindDirection(degrees: number): string {
  if (!Number.isFinite(degrees)) {
    return 'N';
  }
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return directions[index] ?? 'N';
}

/**
 * Formats precipitation depth: mm in Celsius mode ("8mm", "0.4mm") or inches in Fahrenheit mode.
 */
export function formatPrecipitation(mm: number, unit: TemperatureUnit): string {
  if (!Number.isFinite(mm) || mm <= 0) {
    return unit === 'fahrenheit' ? '0in' : '0mm';
  }
  if (unit === 'fahrenheit') {
    const inches = mm / 25.4;
    const formattedInches = inches < 0.1 ? '<0.1' : inches.toFixed(1).replace(/\.0$/, '');
    return `${formattedInches}in`;
  }
  const formattedMm = mm < 1 && mm > 0 ? mm.toFixed(1) : Math.round(mm).toString();
  return `${formattedMm}mm`;
}

/**
 * Formats visibility distance from meters into km (Celsius/metric) or miles (Fahrenheit/imperial).
 */
export function formatVisibility(meters: number | null, unit: TemperatureUnit): string {
  if (meters === null || !Number.isFinite(meters) || meters < 0) {
    return 'N/A';
  }
  if (unit === 'fahrenheit') {
    const miles = meters / 1609.344;
    return miles >= 10 ? `${Math.round(miles)} mi` : `${miles.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

/**
 * Formats UV index value and standard WHO exposure category.
 */
export function formatUvIndex(uv: number | null): { value: string; level: string } {
  if (uv === null || !Number.isFinite(uv) || uv < 0) {
    return { value: 'N/A', level: 'Unavailable' };
  }
  const rounded = uv < 10 ? Number(uv.toFixed(1)).toString() : String(Math.round(uv));
  if (uv < 3) {
    return { value: rounded, level: 'Low' };
  }
  if (uv < 6) {
    return { value: rounded, level: 'Moderate' };
  }
  if (uv < 8) {
    return { value: rounded, level: 'High' };
  }
  if (uv < 11) {
    return { value: rounded, level: 'Very High' };
  }
  return { value: rounded, level: 'Extreme' };
}
