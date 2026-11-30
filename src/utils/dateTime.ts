const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

interface LocalDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  weekdayIndex: number; // 0-6 (Sun-Sat)
}

/**
 * Parses an Open-Meteo local ISO string ("YYYY-MM-DDTHH:mm" or "YYYY-MM-DD")
 * without unintended host-browser timezone shifting.
 */
export function parseLocalIsoParts(isoLocal: string): LocalDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(isoLocal.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const weekdayIndex = utcDate.getUTCDay();

  return { year, month, day, hour, minute, weekdayIndex };
}

/**
 * Formats the hero date/time string in the exact design reference style:
 * "06:09 - Sunday, 6 Oct '19"
 * Uses live wall-clock time in the target IANA timezone when provided, falling back
 * deterministically to Open-Meteo's `current.time` string.
 */
export function formatHeroDateTime(
  fallbackLocalIso: string,
  timezone?: string,
  now?: Date,
): string {
  if (timezone && now) {
    try {
      const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'long',
        hour12: false,
      });
      const parts = formatter.formatToParts(now);
      const getPart = (type: Intl.DateTimeFormatPartTypes): string | undefined =>
        parts.find((p) => p.type === type)?.value;

      const hourRaw = getPart('hour');
      const minuteRaw = getPart('minute');
      const weekday = getPart('weekday');
      const dayRaw = getPart('day');
      const monthRaw = getPart('month');
      const yearRaw = getPart('year');

      if (hourRaw && minuteRaw && weekday && dayRaw && monthRaw && yearRaw) {
        const hour = hourRaw === '24' ? '00' : hourRaw.padStart(2, '0');
        const minute = minuteRaw.padStart(2, '0');
        const monthIndex = Number(monthRaw) - 1;
        const monthLabel = MONTHS[monthIndex] ?? 'Jan';
        const shortYear = yearRaw.slice(-2);
        return `${hour}:${minute} - ${weekday}, ${Number(dayRaw)} ${monthLabel} '${shortYear}`;
      }
    } catch {
      // Fall through to deterministic ISO parser if runtime lacks the timezone
    }
  }

  const parsed = parseLocalIsoParts(fallbackLocalIso);
  if (!parsed) {
    return fallbackLocalIso;
  }

  const hh = parsed.hour.toString().padStart(2, '0');
  const mm = parsed.minute.toString().padStart(2, '0');
  const weekday = WEEKDAYS[parsed.weekdayIndex] ?? 'Sunday';
  const month = MONTHS[parsed.month - 1] ?? 'Jan';
  const yy = parsed.year.toString().slice(-2);

  return `${hh}:${mm} - ${weekday}, ${parsed.day} ${month} '${yy}`;
}

/**
 * Formats an ISO local timestamp ("2026-11-29T07:41") into "07:41".
 */
export function formatClockTime(localIso: string | null | undefined): string {
  if (!localIso) {
    return 'N/A';
  }
  const parsed = parseLocalIsoParts(localIso);
  if (!parsed) {
    return 'N/A';
  }
  return `${parsed.hour.toString().padStart(2, '0')}:${parsed.minute.toString().padStart(2, '0')}`;
}

/**
 * Formats an hourly local ISO timestamp ("2026-11-29T15:00") into "15:00" or "Now".
 */
export function formatHourLabel(localIso: string, isFirst = false): string {
  if (isFirst) {
    return 'Now';
  }
  const parsed = parseLocalIsoParts(localIso);
  if (!parsed) {
    return localIso;
  }
  return `${parsed.hour.toString().padStart(2, '0')}:00`;
}

/**
 * Formats a daily local ISO date ("2026-11-29") into "Today" or "Mon, 30 Nov".
 */
export function formatDailyLabel(dateIso: string, index: number): { day: string; date: string } {
  const parsed = parseLocalIsoParts(dateIso);
  if (!parsed) {
    return { day: index === 0 ? 'Today' : dateIso, date: '' };
  }
  const day = index === 0 ? 'Today' : (SHORT_WEEKDAYS[parsed.weekdayIndex] ?? 'Day');
  const month = MONTHS[parsed.month - 1] ?? 'Jan';
  return {
    day,
    date: `${parsed.day} ${month}`,
  };
}

/**
 * Finds the starting index in Open-Meteo's hourly `time` array matching the location's
 * current local hour ("YYYY-MM-DDTHH"), ensuring international cities slice from their
 * true local hour rather than the browser's timezone.
 */
export function findCurrentHourStartIndex(hourlyTimes: string[], currentTimeIso: string): number {
  if (hourlyTimes.length === 0) {
    return 0;
  }
  const hourPrefix = currentTimeIso.slice(0, 13); // "YYYY-MM-DDTHH"
  const exactHourIndex = hourlyTimes.findIndex((t) => t.slice(0, 13) === hourPrefix);
  if (exactHourIndex !== -1) {
    return exactHourIndex;
  }

  // Fallback: first entry >= currentTimeIso lexicographically (ISO 8601 local order)
  const nextIndex = hourlyTimes.findIndex((t) => t >= currentTimeIso);
  return nextIndex !== -1 ? nextIndex : 0;
}
