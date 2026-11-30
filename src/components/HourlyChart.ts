import {
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type ScriptableContext,
} from 'chart.js';
import type {
  AppState,
  HourlyForecastPoint,
  HourlyMetric,
  TemperatureUnit,
} from '../types/weather';
import { formatHourLabel } from '../utils/dateTime';
import { convertTemperature, formatTemperature } from '../utils/units';
import { describeWeatherCode } from '../utils/weatherCodes';
import { renderIconElement } from './icons';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
);

export interface HourlyChartCallbacks {
  onMetricChange: (metric: HourlyMetric) => void;
}

export class HourlyChart {
  public readonly element: HTMLElement;
  private readonly precipBadgeEl: HTMLSpanElement;
  private readonly metricSwitchEl: HTMLElement;
  private readonly tempMetricBtn: HTMLButtonElement;
  private readonly precipMetricBtn: HTMLButtonElement;
  private readonly chartWrapEl: HTMLElement;
  private readonly canvasEl: HTMLCanvasElement;
  private readonly emptyNoteEl: HTMLParagraphElement;
  private readonly chipsTrackEl: HTMLElement;

  private chartInstance: Chart<'line'> | null = null;
  private currentPoints: HourlyForecastPoint[] = [];
  private currentUnit: TemperatureUnit = 'celsius';
  private currentMetric: HourlyMetric = 'temperature';
  private lastRenderedSignature = '';

  public constructor(private readonly callbacks: HourlyChartCallbacks) {
    this.element = document.createElement('section');
    this.element.className = 'hourly-panel surface-card';
    this.element.setAttribute('aria-labelledby', 'hourly-forecast-heading');

    const headerRow = document.createElement('div');
    headerRow.className = 'surface-header-row';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'surface-title-group';

    const heading = document.createElement('h2');
    heading.id = 'hourly-forecast-heading';
    heading.className = 'surface-heading surface-heading--inline';
    heading.textContent = 'Hourly Forecast';

    this.precipBadgeEl = document.createElement('span');
    this.precipBadgeEl.className = 'header-metric-pill';
    this.precipBadgeEl.hidden = true;

    titleGroup.append(heading, this.precipBadgeEl);

    this.metricSwitchEl = document.createElement('div');
    this.metricSwitchEl.className = 'segmented-pill';
    this.metricSwitchEl.setAttribute('role', 'group');
    this.metricSwitchEl.setAttribute('aria-label', 'Hourly chart metric');

    const thumb = document.createElement('span');
    thumb.className = 'segmented-pill__thumb';
    thumb.setAttribute('aria-hidden', 'true');

    this.tempMetricBtn = document.createElement('button');
    this.tempMetricBtn.type = 'button';
    this.tempMetricBtn.className = 'segmented-pill__btn';
    this.tempMetricBtn.textContent = 'Temperature';
    this.tempMetricBtn.addEventListener('click', () =>
      this.callbacks.onMetricChange('temperature'),
    );

    this.precipMetricBtn = document.createElement('button');
    this.precipMetricBtn.type = 'button';
    this.precipMetricBtn.className = 'segmented-pill__btn';
    this.precipMetricBtn.textContent = 'Precip %';
    this.precipMetricBtn.addEventListener('click', () =>
      this.callbacks.onMetricChange('precipitation'),
    );

    this.metricSwitchEl.append(thumb, this.tempMetricBtn, this.precipMetricBtn);
    headerRow.append(titleGroup, this.metricSwitchEl);

    this.chartWrapEl = document.createElement('div');
    this.chartWrapEl.className = 'hourly-chart-box';

    this.canvasEl = document.createElement('canvas');
    this.canvasEl.setAttribute('aria-label', '24-hour forecast chart');
    this.canvasEl.setAttribute('role', 'img');
    this.chartWrapEl.append(this.canvasEl);

    this.emptyNoteEl = document.createElement('p');
    this.emptyNoteEl.className = 'section-unavailable-note';
    this.emptyNoteEl.hidden = true;
    this.emptyNoteEl.textContent = 'Hourly forecast data is currently unavailable.';

    this.chipsTrackEl = document.createElement('div');
    this.chipsTrackEl.className = 'hourly-strip';
    this.chipsTrackEl.setAttribute('aria-label', '3-hour forecast timeline');

    this.element.append(headerRow, this.chartWrapEl, this.emptyNoteEl, this.chipsTrackEl);
  }

  public update(state: AppState): void {
    const isTemp = state.hourlyMetric === 'temperature';
    this.metricSwitchEl.dataset.metric = state.hourlyMetric;
    this.tempMetricBtn.classList.toggle('is-active', isTemp);
    this.tempMetricBtn.setAttribute('aria-pressed', String(isTemp));
    this.precipMetricBtn.classList.toggle('is-active', !isTemp);
    this.precipMetricBtn.setAttribute('aria-pressed', String(!isTemp));

    if (state.status === 'loading' && !state.weather) {
      this.precipBadgeEl.hidden = true;
      this.chartWrapEl.hidden = true;
      this.emptyNoteEl.hidden = true;
      this.renderSkeletonStrip();
      return;
    }

    if (!state.weather || state.weather.hourly.length === 0) {
      this.precipBadgeEl.hidden = true;
      this.chartWrapEl.hidden = true;
      this.emptyNoteEl.hidden = false;
      this.chipsTrackEl.replaceChildren();
      return;
    }

    this.chartWrapEl.hidden = false;
    this.emptyNoteEl.hidden = true;

    const peakPrecip = Math.max(
      ...state.weather.hourly.map((pt) => Math.round(pt.precipitationProbability)),
    );
    this.precipBadgeEl.textContent = `24h peak rain ${peakPrecip}%`;
    this.precipBadgeEl.hidden = false;

    const nextSig = `${state.weather.location.id}:${state.weather.fetchedAtIso}:${state.unit}:${state.hourlyMetric}`;
    const shouldAnimate = nextSig !== this.lastRenderedSignature;
    this.lastRenderedSignature = nextSig;

    this.currentPoints = state.weather.hourly;
    this.currentUnit = state.unit;
    this.currentMetric = state.hourlyMetric;

    this.renderOrUpdateChart(shouldAnimate);
    this.renderHourlyStrip(state.weather.hourly, state.unit);
  }

  public destroy(): void {
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }
  }

  private renderOrUpdateChart(animateTransition: boolean): void {
    const labels = this.currentPoints.map((pt, idx) => formatHourLabel(pt.timeIso, idx === 0));
    const values = this.currentPoints.map((pt) =>
      this.currentMetric === 'temperature'
        ? convertTemperature(pt.temperatureC, this.currentUnit)
        : Math.round(pt.precipitationProbability),
    );

    const unitSuffix =
      this.currentMetric === 'temperature'
        ? this.currentUnit === 'fahrenheit'
          ? '°F'
          : '°C'
        : '%';

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (this.chartInstance) {
      this.chartInstance.data.labels = labels;
      const dataset = this.chartInstance.data.datasets[0];
      if (dataset) {
        dataset.data = values;
        dataset.label = this.currentMetric === 'temperature' ? 'Temperature' : 'Precip Probability';
      }
      const yScale = this.chartInstance.options.scales?.['y'];
      if (yScale) {
        yScale.min = this.currentMetric === 'precipitation' ? 0 : undefined;
        yScale.max = this.currentMetric === 'precipitation' ? 100 : undefined;
        if (yScale.ticks) {
          yScale.ticks.callback = (val) =>
            `${val}${this.currentMetric === 'precipitation' ? '%' : '°'}`;
        }
      }
      this.chartInstance.update(!animateTransition || prefersReduced ? 'none' : undefined);
      return;
    }

    const config: ChartConfiguration<'line'> = {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: this.currentMetric === 'temperature' ? 'Temperature' : 'Precip Probability',
            data: values,
            borderColor: '#0284c7',
            borderWidth: 2.2,
            tension: 0.35,
            fill: true,
            pointRadius: 0,
            pointHoverRadius: 4.5,
            pointHoverBackgroundColor: '#ffffff',
            pointHoverBorderColor: '#0284c7',
            pointHoverBorderWidth: 2.2,
            pointHitRadius: 14,
            backgroundColor: (context: ScriptableContext<'line'>) => {
              const chart = context.chart;
              const { ctx, chartArea } = chart;
              if (!chartArea) {
                return 'rgba(2, 132, 199, 0.08)';
              }
              const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              gradient.addColorStop(0, 'rgba(2, 132, 199, 0.14)');
              gradient.addColorStop(1, 'rgba(2, 132, 199, 0)');
              return gradient;
            },
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: prefersReduced ? 0 : 190,
          easing: 'easeOutCubic',
        },
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            titleColor: '#0b1220',
            bodyColor: '#334155',
            borderColor: 'rgba(15, 23, 42, 0.12)',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 10,
            displayColors: false,
            titleFont: {
              family: "'Plus Jakarta Sans', sans-serif",
              size: 12,
              weight: 600,
            },
            bodyFont: {
              family: "'Outfit', sans-serif",
              size: 12,
              weight: 500,
            },
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                const pt = this.currentPoints[idx];
                if (!pt) {
                  return '';
                }
                const label = formatHourLabel(pt.timeIso, idx === 0);
                const cond = describeWeatherCode(pt.weatherCode, pt.isDay);
                return `${label} · ${cond.label}`;
              },
              label: (item) => {
                const idx = item.dataIndex;
                const pt = this.currentPoints[idx];
                if (!pt) {
                  return `${item.formattedValue}${unitSuffix}`;
                }
                const tempText = formatTemperature(pt.temperatureC, this.currentUnit, true);
                const rainText = `${Math.round(pt.precipitationProbability)}% precip`;
                return `${tempText}  ·  ${rainText}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              color: 'rgba(15, 23, 42, 0.05)',
            },
            border: {
              display: false,
            },
            ticks: {
              color: '#64748b',
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 7,
              font: {
                family: "'Outfit', sans-serif",
                size: 11,
              },
            },
          },
          y: {
            min: this.currentMetric === 'precipitation' ? 0 : undefined,
            max: this.currentMetric === 'precipitation' ? 100 : undefined,
            grid: {
              color: 'rgba(15, 23, 42, 0.06)',
            },
            border: {
              display: false,
            },
            ticks: {
              color: '#64748b',
              maxTicksLimit: 4,
              padding: 6,
              font: {
                family: "'Outfit', sans-serif",
                size: 11,
              },
              callback: (val) => `${val}${this.currentMetric === 'precipitation' ? '%' : '°'}`,
            },
          },
        },
      },
    };

    this.chartInstance = new Chart(this.canvasEl, config);
  }

  private renderHourlyStrip(points: HourlyForecastPoint[], unit: TemperatureUnit): void {
    this.chipsTrackEl.replaceChildren();
    const sampled = points.filter((_, idx) => idx % 3 === 0).slice(0, 8);

    for (let i = 0; i < sampled.length; i += 1) {
      const pt = sampled[i];
      if (!pt) {
        continue;
      }
      const cond = describeWeatherCode(pt.weatherCode, pt.isDay);

      const chip = document.createElement('div');
      chip.className = i === 0 ? 'hourly-chip is-now' : 'hourly-chip';
      chip.title = `${formatHourLabel(pt.timeIso, i === 0)}: ${cond.label}, ${Math.round(pt.precipitationProbability)}% precip probability`;

      const timeEl = document.createElement('span');
      timeEl.className = 'hourly-chip__time';
      timeEl.textContent = formatHourLabel(pt.timeIso, i === 0);

      const iconEl = renderIconElement(cond.icon, {
        size: 17,
        strokeWidth: 1.85,
        className: 'hourly-chip__icon',
      });

      const tempEl = document.createElement('span');
      tempEl.className = 'hourly-chip__temp';
      tempEl.textContent = formatTemperature(pt.temperatureC, unit);

      const popEl = document.createElement('span');
      popEl.className =
        pt.precipitationProbability >= 20 ? 'hourly-chip__pop is-wet' : 'hourly-chip__pop';
      popEl.textContent = `${Math.round(pt.precipitationProbability)}%`;

      chip.append(timeEl, iconEl, tempEl, popEl);
      this.chipsTrackEl.append(chip);
    }
  }

  private renderSkeletonStrip(): void {
    this.chipsTrackEl.replaceChildren();
    for (let i = 0; i < 8; i += 1) {
      const skel = document.createElement('div');
      skel.className = 'skeleton-block skeleton-block--chip';
      this.chipsTrackEl.append(skel);
    }
  }
}
