import { describe, expect, it } from 'vitest';
import {
  celsiusToFahrenheit,
  convertTemperature,
  fahrenheitToCelsius,
  formatHeroTemperature,
  formatPrecipitation,
  formatTemperature,
  formatUvIndex,
  formatVisibility,
  formatWindDirection,
  formatWindSpeed,
} from '../src/utils/units';

describe('units utility', () => {
  it('converts accurately between Celsius and Fahrenheit', () => {
    expect(celsiusToFahrenheit(0)).toBe(32);
    expect(celsiusToFahrenheit(100)).toBe(212);
    expect(celsiusToFahrenheit(-40)).toBe(-40);
    expect(fahrenheitToCelsius(32)).toBe(0);
    expect(fahrenheitToCelsius(68)).toBe(20);
  });

  it('rounds display temperatures cleanly and avoids negative zero', () => {
    expect(convertTemperature(-0.2, 'celsius')).toBe(0);
    expect(Object.is(convertTemperature(-0.2, 'celsius'), -0)).toBe(false);
    expect(convertTemperature(8.3, 'celsius')).toBe(8);
    expect(convertTemperature(8.3, 'fahrenheit')).toBe(47);
    expect(convertTemperature(Number.NaN, 'celsius')).toBe(0);
  });

  it('formats hero temperature with zero-padded single digits matching "08°"', () => {
    expect(formatHeroTemperature(8, 'celsius')).toBe('08°');
    expect(formatHeroTemperature(0, 'celsius')).toBe('00°');
    expect(formatHeroTemperature(23.6, 'celsius')).toBe('24°');
    expect(formatHeroTemperature(-3.2, 'celsius')).toBe('-03°');
    expect(formatHeroTemperature(8, 'fahrenheit')).toBe('46°');
  });

  it('formats compact temperatures with and without unit suffix', () => {
    expect(formatTemperature(8, 'celsius')).toBe('8°');
    expect(formatTemperature(8, 'celsius', true)).toBe('8°C');
    expect(formatTemperature(20, 'fahrenheit', true)).toBe('68°F');
  });

  it('formats wind speed, wind direction, and precipitation consistently per unit', () => {
    expect(formatWindSpeed(8, 'celsius')).toBe('8km/h');
    expect(formatWindSpeed(16.09, 'fahrenheit')).toBe('10mph');
    expect(formatWindDirection(0)).toBe('N');
    expect(formatWindDirection(90)).toBe('E');
    expect(formatWindDirection(225)).toBe('SW');
    expect(formatWindDirection(359)).toBe('N');
    expect(formatPrecipitation(8, 'celsius')).toBe('8mm');
    expect(formatPrecipitation(0.4, 'celsius')).toBe('0.4mm');
    expect(formatPrecipitation(0, 'celsius')).toBe('0mm');
    expect(formatPrecipitation(25.4, 'fahrenheit')).toBe('1in');
  });

  it('formats visibility and UV index cleanly with honest N/A fallback for missing values', () => {
    expect(formatVisibility(10000, 'celsius')).toBe('10 km');
    expect(formatVisibility(4500, 'celsius')).toBe('4.5 km');
    expect(formatVisibility(16093.44, 'fahrenheit')).toBe('10 mi');
    expect(formatVisibility(null, 'celsius')).toBe('N/A');

    expect(formatUvIndex(1.8)).toEqual({ value: '1.8', level: 'Low' });
    expect(formatUvIndex(4.2)).toEqual({ value: '4.2', level: 'Moderate' });
    expect(formatUvIndex(7.1)).toEqual({ value: '7.1', level: 'High' });
    expect(formatUvIndex(9.5)).toEqual({ value: '9.5', level: 'Very High' });
    expect(formatUvIndex(12)).toEqual({ value: '12', level: 'Extreme' });
    expect(formatUvIndex(null)).toEqual({ value: 'N/A', level: 'Unavailable' });
  });
});
