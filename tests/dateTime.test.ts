import { describe, expect, it } from 'vitest';
import {
  findCurrentHourStartIndex,
  formatClockTime,
  formatDailyLabel,
  formatHeroDateTime,
  formatHourLabel,
  parseLocalIsoParts,
} from '../src/utils/dateTime';

describe('dateTime utility', () => {
  it('parses local ISO timestamps without host timezone drift', () => {
    const parts = parseLocalIsoParts('2019-10-06T06:09');
    expect(parts).toEqual({
      year: 2019,
      month: 10,
      day: 6,
      hour: 6,
      minute: 9,
      weekdayIndex: 0, // Sunday
    });
  });

  it('formats hero date/time in exact "06:09 - Sunday, 6 Oct \'19" reference style', () => {
    expect(formatHeroDateTime('2019-10-06T06:09')).toBe("06:09 - Sunday, 6 Oct '19");
    const fixedInstant = new Date('2026-11-29T14:05:00Z');
    expect(formatHeroDateTime('2026-11-29T14:05', 'UTC', fixedInstant)).toBe(
      "14:05 - Sunday, 29 Nov '26",
    );
  });

  it('formats hourly, daily, and sunrise/sunset clock labels cleanly', () => {
    expect(formatHourLabel('2026-11-29T14:00', true)).toBe('Now');
    expect(formatHourLabel('2026-11-29T09:00', false)).toBe('09:00');
    expect(formatClockTime('2026-11-29T07:41')).toBe('07:41');
    expect(formatClockTime(null)).toBe('N/A');
    expect(formatDailyLabel('2026-11-29', 0)).toEqual({ day: 'Today', date: '29 Nov' });
    expect(formatDailyLabel('2026-11-30', 1)).toEqual({ day: 'Mon', date: '30 Nov' });
  });

  it('aligns hourly forecast start index to the city current local hour', () => {
    const times = ['2026-11-29T12:00', '2026-11-29T13:00', '2026-11-29T14:00', '2026-11-29T15:00'];
    expect(findCurrentHourStartIndex(times, '2026-11-29T14:22')).toBe(2);
    expect(findCurrentHourStartIndex([], '2026-11-29T14:22')).toBe(0);
  });
});
