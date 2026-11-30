import type { AppState } from '../types/weather';
import { renderIconElement } from './icons';

export interface StatusBannerCallbacks {
  onRetry: () => void;
}

export class StatusBanner {
  public readonly element: HTMLElement;
  private readonly iconSlot: HTMLElement;
  private readonly textEl: HTMLSpanElement;
  private readonly retryBtn: HTMLButtonElement;

  public constructor(private readonly callbacks: StatusBannerCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'status-banner control-capsule';
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-live', 'polite');
    this.element.hidden = true;

    this.iconSlot = document.createElement('span');
    this.iconSlot.className = 'status-banner__icon';

    this.textEl = document.createElement('span');
    this.textEl.className = 'status-banner__text';

    this.retryBtn = document.createElement('button');
    this.retryBtn.type = 'button';
    this.retryBtn.className = 'status-banner__action';
    this.retryBtn.textContent = 'Retry';
    this.retryBtn.addEventListener('click', () => this.callbacks.onRetry());

    this.element.append(this.iconSlot, this.textEl, this.retryBtn);
  }

  public update(state: AppState): void {
    const showOffline = state.isOffline;
    const showTransientError = state.status === 'error' && state.weather !== null;

    if (!showOffline && !showTransientError) {
      this.element.hidden = true;
      return;
    }

    this.element.hidden = false;
    this.iconSlot.replaceChildren(
      renderIconElement(showOffline ? 'offline' : 'alert', { size: 15, strokeWidth: 1.9 }),
    );

    if (showOffline) {
      this.textEl.textContent = state.weather
        ? 'Offline · displaying last retrieved weather observations.'
        : 'Offline · check your network connection to load weather.';
    } else {
      this.textEl.textContent = state.errorMessage ?? 'Unable to refresh weather observations.';
    }
  }
}
