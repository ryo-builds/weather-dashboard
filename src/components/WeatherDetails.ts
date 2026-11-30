import type { AppState } from '../types/weather';
import { formatClockTime, parseLocalIsoParts } from '../utils/dateTime';
import {
  formatPrecipitation,
  formatUvIndex,
  formatVisibility,
  formatWindDirection,
  formatWindSpeed,
} from '../utils/units';
import { renderIconElement, type UiIconName } from './icons';

interface MetricCellSpec {
  id: string;
  icon: UiIconName;
  label: string;
  value: string;
  sublabel: string;
}

function computeDaylightDuration(
  sunriseIso: string | null | undefined,
  sunsetIso: string | null | undefined,
): string {
  if (!sunriseIso || !sunsetIso) {
    return 'Solar schedule';
  }
  const rise = parseLocalIsoParts(sunriseIso);
  const set = parseLocalIsoParts(sunsetIso);
  if (!rise || !set) {
    return 'Solar schedule';
  }
  const diffMins = set.hour * 60 + set.minute - (rise.hour * 60 + rise.minute);
  if (diffMins <= 0) {
    return 'Solar schedule';
  }
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return `${hours}h ${mins}m daylight`;
}

export class WeatherDetails {
  public readonly element: HTMLElement;
  private readonly listEl: HTMLDListElement;

  public constructor() {
    this.element = document.createElement('section');
    this.element.className = 'metrics-panel surface-card';
    this.element.setAttribute('aria-labelledby', 'weather-details-heading');

    const heading = document.createElement('h2');
    heading.id = 'weather-details-heading';
    heading.className = 'surface-heading';
    heading.textContent = 'Current Conditions';

    this.listEl = document.createElement('dl');
    this.listEl.className = 'details-grid';

    this.element.append(heading, this.listEl);
  }

  public update(state: AppState): void {
    this.listEl.replaceChildren();

    if (state.status === 'loading' && !state.weather) {
      for (let i = 0; i < 6; i += 1) {
        const cell = document.createElement('div');
        cell.className = 'details-row details-cell';
        cell.innerHTML = `
          <dt class="skeleton-block skeleton-block--label"></dt>
          <dd class="skeleton-block skeleton-block--value"></dd>
        `;
        this.listEl.append(cell);
      }
      return;
    }

    if (!state.weather) {
      const emptyNote = document.createElement('p');
      emptyNote.className = 'section-unavailable-note';
      emptyNote.textContent = 'Atmospheric metrics are currently unavailable.';
      this.listEl.append(emptyNote);
      return;
    }

    const { current, daily } = state.weather;
    const { unit } = state;
    const today = daily[0];
    const compass = formatWindDirection(current.windDirectionDeg);
    const uvVal = current.uvIndex ?? today?.uvIndexMax ?? null;
    const uvFormatted = formatUvIndex(uvVal);

    const visibilityNote =
      current.visibilityMeters === null
        ? 'Unavailable'
        : current.visibilityMeters >= 10_000
          ? 'Clear view'
          : current.visibilityMeters >= 4_000
            ? 'Moderate range'
            : 'Reduced range';

    const windSub =
      current.windGustsKmh !== null
        ? `${compass} · Gusts ${formatWindSpeed(current.windGustsKmh, unit)}`
        : `${compass} · ${Math.round(current.windDirectionDeg)}°`;

    const cells: MetricCellSpec[] = [
      {
        id: 'humidity',
        icon: 'droplets',
        label: 'Humidity',
        value: `${Math.round(current.humidityPercent)}%`,
        sublabel: `Cloud cover ${Math.round(current.cloudCoverPercent)}%`,
      },
      {
        id: 'wind',
        icon: 'wind',
        label: 'Wind',
        value: formatWindSpeed(current.windSpeedKmh, unit),
        sublabel: windSub,
      },
      {
        id: 'uv',
        icon: 'sun',
        label: 'UV Index',
        value: uvFormatted.value,
        sublabel: uvFormatted.level,
      },
      {
        id: 'visibility',
        icon: 'eye',
        label: 'Visibility',
        value: formatVisibility(current.visibilityMeters, unit),
        sublabel: visibilityNote,
      },
      {
        id: 'pressure',
        icon: 'gauge',
        label: 'Pressure',
        value: `${Math.round(current.pressureHpa)} hPa`,
        sublabel: `Rain ${formatPrecipitation(current.precipitationMm, unit)}`,
      },
      {
        id: 'sun',
        icon: 'sunrise',
        label: 'Sunrise & Sunset',
        value: `${formatClockTime(today?.sunriseIso)} / ${formatClockTime(today?.sunsetIso)}`,
        sublabel: computeDaylightDuration(today?.sunriseIso, today?.sunsetIso),
      },
    ];

    for (const item of cells) {
      const cell = document.createElement('div');
      cell.className = 'details-row details-cell';
      cell.dataset.metric = item.id;

      const dt = document.createElement('dt');
      dt.className = 'details-row__label';
      dt.append(renderIconElement(item.icon, { size: 14, strokeWidth: 1.9 }));
      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;
      dt.append(labelSpan);

      const dd = document.createElement('dd');
      dd.className = 'details-cell__body';

      const valSpan = document.createElement('span');
      valSpan.className = 'details-row__value';
      valSpan.textContent = item.value;

      const subSpan = document.createElement('span');
      subSpan.className = 'details-cell__sub';
      subSpan.textContent = item.sublabel;

      dd.append(valSpan, subSpan);
      cell.append(dt, dd);
      this.listEl.append(cell);
    }
  }
}
