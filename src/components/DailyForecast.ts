import type { AppState } from '../types/weather';
import { formatDailyLabel } from '../utils/dateTime';
import { formatTemperature } from '../utils/units';
import { describeWeatherCode } from '../utils/weatherCodes';
import { renderIconElement } from './icons';

export class DailyForecast {
  public readonly element: HTMLElement;
  private readonly listEl: HTMLUListElement;

  public constructor() {
    this.element = document.createElement('section');
    this.element.className = 'daily-panel surface-card';
    this.element.setAttribute('aria-labelledby', 'daily-forecast-heading');

    const heading = document.createElement('h2');
    heading.id = 'daily-forecast-heading';
    heading.className = 'surface-heading';
    heading.textContent = '7-Day Forecast';

    this.listEl = document.createElement('ul');
    this.listEl.className = 'daily-list';

    this.element.append(heading, this.listEl);
  }

  public update(state: AppState): void {
    this.listEl.replaceChildren();

    if (state.status === 'loading' && !state.weather) {
      for (let i = 0; i < 7; i += 1) {
        const li = document.createElement('li');
        li.className = 'daily-row';
        li.innerHTML = `
          <span class="skeleton-block skeleton-block--label"></span>
          <span class="skeleton-block skeleton-block--value"></span>
        `;
        this.listEl.append(li);
      }
      return;
    }

    if (!state.weather || state.weather.daily.length === 0) {
      const li = document.createElement('li');
      li.className = 'section-unavailable-note';
      li.textContent = '7-day forecast is currently unavailable.';
      this.listEl.append(li);
      return;
    }

    const { daily } = state.weather;
    const { unit } = state;

    const weekMinC = Math.min(...daily.map((d) => d.tempMinC));
    const weekMaxC = Math.max(...daily.map((d) => d.tempMaxC));
    const weekSpan = Math.max(1, weekMaxC - weekMinC);

    daily.forEach((dayItem, index) => {
      const li = document.createElement('li');
      li.className = index === 0 ? 'daily-row is-today' : 'daily-row';

      const { day, date } = formatDailyLabel(dayItem.dateIso, index);
      const condition = describeWeatherCode(dayItem.weatherCode, true);

      const dayCol = document.createElement('div');
      dayCol.className = 'daily-row__day-col';

      const dayName = document.createElement('span');
      dayName.className = 'daily-row__day';
      dayName.textContent = day;

      const dateSub = document.createElement('span');
      dateSub.className = 'daily-row__date';
      dateSub.textContent = date;

      dayCol.append(dayName, dateSub);

      const condCol = document.createElement('div');
      condCol.className = 'daily-row__cond-col';
      condCol.title = condition.label;
      condCol.append(renderIconElement(condition.icon, { size: 18, strokeWidth: 1.85 }));

      if (dayItem.precipitationProbabilityMax > 0) {
        const precipEl = document.createElement('span');
        precipEl.className = 'daily-row__precip';
        precipEl.textContent = `${Math.round(dayItem.precipitationProbabilityMax)}%`;
        condCol.append(precipEl);
      }

      const rangeCol = document.createElement('div');
      rangeCol.className = 'daily-row__range-col';

      const minEl = document.createElement('span');
      minEl.className = 'daily-row__min';
      minEl.textContent = formatTemperature(dayItem.tempMinC, unit);

      const barTrack = document.createElement('span');
      barTrack.className = 'daily-range-track';
      barTrack.setAttribute('aria-hidden', 'true');

      const leftPct = ((dayItem.tempMinC - weekMinC) / weekSpan) * 100;
      const widthPct = Math.max(12, ((dayItem.tempMaxC - dayItem.tempMinC) / weekSpan) * 100);

      const barFill = document.createElement('span');
      barFill.className = 'daily-range-fill';
      barFill.style.left = `${Math.max(0, Math.min(88, leftPct))}%`;
      barFill.style.width = `${Math.min(100 - leftPct, widthPct)}%`;
      barTrack.append(barFill);

      const maxEl = document.createElement('span');
      maxEl.className = 'daily-row__max';
      maxEl.textContent = formatTemperature(dayItem.tempMaxC, unit);

      rangeCol.append(minEl, barTrack, maxEl);
      li.append(dayCol, condCol, rangeCol);
      this.listEl.append(li);
    });
  }
}
