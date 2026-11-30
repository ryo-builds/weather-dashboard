import { describe, expect, it } from 'vitest';
import { describeWeatherCode } from '../src/utils/weatherCodes';

describe('weatherCodes mapping', () => {
  it('resolves day vs night clear sky icons and moods', () => {
    const clearDay = describeWeatherCode(0, true);
    expect(clearDay.icon).toBe('sun');
    expect(clearDay.mood).toBe('clear-day');
    expect(clearDay.shortLabel).toBe('Clear');

    const clearNight = describeWeatherCode(0, false);
    expect(clearNight.icon).toBe('moon');
    expect(clearNight.mood).toBe('clear-night');
    expect(clearNight.label).toBe('Clear night');
  });

  it('maps rain, fog, snow, and thunderstorm WMO codes accurately', () => {
    expect(describeWeatherCode(61, true)).toMatchObject({
      shortLabel: 'Rainy',
      icon: 'cloud-rain',
      mood: 'rain',
    });

    expect(describeWeatherCode(45, true)).toMatchObject({
      shortLabel: 'Misty',
      icon: 'cloud-fog',
      mood: 'fog',
    });

    expect(describeWeatherCode(75, false)).toMatchObject({
      shortLabel: 'Snowy',
      icon: 'cloud-snow',
      mood: 'snow',
    });

    expect(describeWeatherCode(95, true)).toMatchObject({
      shortLabel: 'Stormy',
      icon: 'cloud-lightning',
      mood: 'storm',
    });
  });

  it('falls back gracefully on unrecognized WMO codes', () => {
    const unknown = describeWeatherCode(999, true);
    expect(unknown.icon).toBe('cloud');
    expect(unknown.mood).toBe('cloudy');
  });
});
