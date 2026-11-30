import type { AppState, LocationItem, TemperatureUnit } from '../types/weather';
import { formatClockTime, formatHeroDateTime } from '../utils/dateTime';
import { convertTemperature, formatHeroTemperature, formatTemperature } from '../utils/units';
import { describeWeatherCode } from '../utils/weatherCodes';
import { AtmosphereStage } from './AtmosphereStage';
import { renderIconElement } from './icons';

export interface HeroCanvasCallbacks {
  onRetryClick: () => void;
}

function formatRegionCountry(loc: LocationItem): string {
  const parts: string[] = [];
  if (loc.admin1 && loc.admin1.toLowerCase() !== loc.name.toLowerCase()) {
    parts.push(loc.admin1);
  }
  if (loc.country && loc.country.toLowerCase() !== loc.name.toLowerCase()) {
    parts.push(loc.country);
  }
  return parts.join(', ') || loc.country;
}

function formatAnimatedTemp(val: number): string {
  const absPadded = Math.abs(val).toString().padStart(2, '0');
  const prefix = val < 0 ? '-' : '';
  return `${prefix}${absPadded}°`;
}

export class HeroCanvas {
  public readonly element: HTMLElement;
  private readonly atmosphereStage: AtmosphereStage;
  private readonly lensHostEl: HTMLElement;
  private clockIntervalId: ReturnType<typeof setInterval> | null = null;
  private tempRafId: number | null = null;
  private latestState: AppState | null = null;
  private lastDisplayedTempInt: number | null = null;
  private lastRenderedUnit: TemperatureUnit = 'celsius';

  public constructor(private readonly callbacks: HeroCanvasCallbacks) {
    this.element = document.createElement('section');
    this.element.className = 'hero-showcase';
    this.element.setAttribute('aria-label', 'Current weather overview');

    this.atmosphereStage = new AtmosphereStage();
    this.lensHostEl = document.createElement('div');
    this.lensHostEl.className = 'hero-lens-host';
    this.lensHostEl.setAttribute('aria-live', 'polite');

    this.element.append(this.atmosphereStage.element, this.lensHostEl);

    this.clockIntervalId = setInterval(() => {
      this.refreshLiveTimestamp();
    }, 30_000);
  }

  public update(state: AppState): void {
    this.latestState = state;

    if (state.weather) {
      const cond = describeWeatherCode(
        state.weather.current.weatherCode,
        state.weather.current.isDay,
      );
      this.atmosphereStage.setMood(cond.mood);
    }
    this.atmosphereStage.setCityAsset(state.cityAsset);

    this.renderLens(state);
  }

  public destroy(): void {
    this.atmosphereStage.destroy();
    if (this.clockIntervalId !== null) {
      clearInterval(this.clockIntervalId);
      this.clockIntervalId = null;
    }
    if (this.tempRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.tempRafId);
      this.tempRafId = null;
    }
  }

  private renderLens(state: AppState): void {
    this.lensHostEl.replaceChildren();

    if (state.status === 'loading' && !state.weather) {
      this.lastDisplayedTempInt = null;
      const lens = document.createElement('div');
      lens.className = 'hero-lens glass-lens';
      lens.setAttribute('aria-label', `Loading weather for ${state.activeLocation.name}`);
      lens.innerHTML = `
        <div class="hero-lens__header">
          <div>
            <h1 class="hero-location-title">${state.activeLocation.name}</h1>
            <p class="hero-region-text">${formatRegionCountry(state.activeLocation)}</p>
          </div>
          <div class="skeleton-block skeleton-block--date"></div>
        </div>
        <div class="hero-lens__primary">
          <div class="skeleton-block skeleton-block--temp"></div>
          <div class="hero-skeleton-stack">
            <div class="skeleton-block skeleton-block--cond"></div>
            <div class="skeleton-block skeleton-block--sub"></div>
          </div>
        </div>
      `;
      this.lensHostEl.append(lens);
      return;
    }

    if (state.status === 'error' && !state.weather) {
      this.lastDisplayedTempInt = null;
      const errLens = document.createElement('div');
      errLens.className = 'hero-lens hero-lens--error glass-lens';

      const cityHeading = document.createElement('h1');
      cityHeading.className = 'hero-location-title';
      cityHeading.textContent = state.activeLocation.name;

      const msg = document.createElement('p');
      msg.className = 'hero-error-state__msg';
      msg.textContent =
        state.errorMessage ?? 'Weather observations could not be loaded for this location.';

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'primary-retry-btn';
      retryBtn.textContent = 'Retry Connection';
      retryBtn.addEventListener('click', () => this.callbacks.onRetryClick());

      errLens.append(cityHeading, msg, retryBtn);
      this.lensHostEl.append(errLens);
      return;
    }

    if (!state.weather) {
      return;
    }

    const { weather, unit } = state;
    const condition = describeWeatherCode(weather.current.weatherCode, weather.current.isDay);
    const today = weather.daily[0];
    const targetTempInt = convertTemperature(weather.current.temperatureC, unit);

    const lens = document.createElement('div');
    lens.className = 'hero-lens glass-lens';

    // 1. City, Country, Local Date & Time
    const headerRow = document.createElement('div');
    headerRow.className = 'hero-lens__header';

    const locationCol = document.createElement('div');
    locationCol.className = 'hero-location-col';

    const titleRow = document.createElement('div');
    titleRow.className = 'hero-title-row';

    const cityHeading = document.createElement('h1');
    cityHeading.className = 'hero-location-title';
    cityHeading.textContent = weather.location.name;

    const regionText = document.createElement('span');
    regionText.className = 'hero-region-text';
    regionText.textContent = formatRegionCountry(weather.location);

    titleRow.append(cityHeading, regionText);

    const dateTimeEl = document.createElement('p');
    dateTimeEl.className = 'hero-datetime';
    dateTimeEl.dataset.role = 'hero-live-clock';
    dateTimeEl.textContent = formatHeroDateTime(
      weather.current.timeIso,
      weather.timezone,
      new Date(),
    );

    locationCol.append(titleRow, dateTimeEl);
    headerRow.append(locationCol);

    // 2. Current Temperature, Condition & Feels-Like
    const primaryRow = document.createElement('div');
    primaryRow.className = 'hero-lens__primary';

    const tempEl = document.createElement('div');
    tempEl.className = 'hero-temperature';
    tempEl.textContent = formatHeroTemperature(weather.current.temperatureC, unit);

    const condBlock = document.createElement('div');
    condBlock.className = 'hero-condition-block';

    const condTop = document.createElement('div');
    condTop.className = 'hero-condition-top';

    const iconWrap = document.createElement('span');
    iconWrap.className = 'hero-condition-icon';
    iconWrap.append(renderIconElement(condition.icon, { size: 30, strokeWidth: 1.9 }));

    const condLabel = document.createElement('span');
    condLabel.className = 'hero-condition-label';
    condLabel.textContent = condition.shortLabel;

    const condDetail = document.createElement('span');
    condDetail.className = 'hero-condition-detail';
    condDetail.textContent = condition.label;

    condTop.append(iconWrap, condLabel, condDetail);

    const feelsEl = document.createElement('p');
    feelsEl.className = 'hero-feels-line';
    const highLowText = today
      ? `H ${formatTemperature(today.tempMaxC, unit)} · L ${formatTemperature(today.tempMinC, unit)} · `
      : '';
    feelsEl.textContent = `${highLowText}Feels like ${formatTemperature(weather.current.apparentTemperatureC, unit)}`;

    condBlock.append(condTop, feelsEl);
    primaryRow.append(tempEl, condBlock);

    // 3. Quick Priority Strip: Precip Probability, Sunrise, Sunset
    const summaryStrip = document.createElement('div');
    summaryStrip.className = 'hero-summary-strip';

    const precipVal =
      weather.current.precipitationProbability ?? today?.precipitationProbabilityMax ?? null;
    const precipChip = document.createElement('span');
    precipChip.className = 'hero-stat-pill';
    precipChip.append(renderIconElement('droplets', { size: 14, strokeWidth: 1.9 }));
    const precipText = document.createElement('span');
    precipText.textContent = precipVal !== null ? `Precip ${Math.round(precipVal)}%` : 'Precip N/A';
    precipChip.append(precipText);

    const sunriseChip = document.createElement('span');
    sunriseChip.className = 'hero-stat-pill';
    sunriseChip.append(renderIconElement('sunrise', { size: 14, strokeWidth: 1.9 }));
    const sunriseText = document.createElement('span');
    sunriseText.textContent = `Sunrise ${formatClockTime(today?.sunriseIso)}`;
    sunriseChip.append(sunriseText);

    const sunsetChip = document.createElement('span');
    sunsetChip.className = 'hero-stat-pill';
    sunsetChip.append(renderIconElement('sunset', { size: 14, strokeWidth: 1.9 }));
    const sunsetText = document.createElement('span');
    sunsetText.textContent = `Sunset ${formatClockTime(today?.sunsetIso)}`;
    sunsetChip.append(sunsetText);

    summaryStrip.append(precipChip, sunriseChip, sunsetChip);

    lens.append(headerRow, primaryRow, summaryStrip);
    this.lensHostEl.append(lens);

    this.animateTemperature(tempEl, targetTempInt, unit);
    this.lastDisplayedTempInt = targetTempInt;
    this.lastRenderedUnit = unit;
  }

  private animateTemperature(tempEl: HTMLElement, targetInt: number, unit: TemperatureUnit): void {
    if (this.tempRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.tempRafId);
      this.tempRafId = null;
    }

    const fromInt = this.lastDisplayedTempInt;
    const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent ?? '');
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (
      fromInt === null ||
      fromInt === targetInt ||
      isJsdom ||
      prefersReduced ||
      this.lastRenderedUnit !== unit ||
      typeof requestAnimationFrame !== 'function'
    ) {
      tempEl.textContent = formatAnimatedTemp(targetInt);
      return;
    }

    const durationMs = 190;
    const startTime = performance.now();

    const step = (now: number): void => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = Math.round(fromInt + (targetInt - fromInt) * eased);
      tempEl.textContent = formatAnimatedTemp(val);

      if (progress < 1) {
        this.tempRafId = requestAnimationFrame(step);
      } else {
        this.tempRafId = null;
        tempEl.textContent = formatAnimatedTemp(targetInt);
      }
    };

    this.tempRafId = requestAnimationFrame(step);
  }

  private refreshLiveTimestamp(): void {
    if (!this.latestState?.weather) {
      return;
    }
    const clockEl = this.lensHostEl.querySelector<HTMLElement>('[data-role="hero-live-clock"]');
    if (!clockEl) {
      return;
    }
    clockEl.textContent = formatHeroDateTime(
      this.latestState.weather.current.timeIso,
      this.latestState.weather.timezone,
      new Date(),
    );
  }
}
