import { areSameLocations } from '../services/storageService';
import type { AppState, LocationItem, TemperatureUnit } from '../types/weather';
import { renderIconElement } from './icons';

export interface SearchPanelCallbacks {
  onQueryChange: (query: string) => void;
  onSubmitSearch: (selectFirstIfReady: boolean) => void;
  onClearSearch: () => void;
  onSetSearchOpen: (open: boolean) => void;
  onMoveHighlight: (delta: 1 | -1) => void;
  onSelectLocation: (location: LocationItem) => void;
  onRemoveRecent: (locationId: string) => void;
  onUnitSelect: (unit: TemperatureUnit) => void;
  onLocateClick: () => void;
  onRefreshClick: () => void;
}

function formatCoordinatesBadge(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(1)}°${ns}, ${Math.abs(lon).toFixed(1)}°${ew}`;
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

export class SearchPanel {
  public readonly element: HTMLElement;
  private readonly searchRootEl: HTMLElement;
  private readonly inputEl: HTMLInputElement;
  private readonly clearBtnEl: HTMLButtonElement;
  private readonly shortcutHintEl: HTMLSpanElement;
  private readonly popoverEl: HTMLElement;
  private readonly listContainerEl: HTMLElement;
  private readonly unitSwitchEl: HTMLElement;
  private readonly unitCelsiusBtn: HTMLButtonElement;
  private readonly unitFahrenheitBtn: HTMLButtonElement;
  private readonly locateBtn: HTMLButtonElement;
  private readonly refreshBtn: HTMLButtonElement;

  public constructor(private readonly callbacks: SearchPanelCallbacks) {
    this.element = document.createElement('header');
    this.element.className = 'top-command-bar';

    const brandWrap = document.createElement('div');
    brandWrap.className = 'brand-cluster';

    const brandDot = document.createElement('span');
    brandDot.className = 'brand-dot';
    brandDot.setAttribute('aria-hidden', 'true');

    const brandTitle = document.createElement('span');
    brandTitle.className = 'brand-wordmark';
    brandTitle.textContent = 'the.weather';

    brandWrap.append(brandDot, brandTitle);

    this.searchRootEl = document.createElement('div');
    this.searchRootEl.className = 'search-command';

    const form = document.createElement('form');
    form.className = 'search-capsule control-capsule';
    form.setAttribute('role', 'search');
    form.noValidate = true;

    const searchIcon = renderIconElement('search', {
      size: 16,
      strokeWidth: 1.9,
      className: 'search-capsule__icon',
    });

    const label = document.createElement('label');
    label.htmlFor = 'location-search-input';
    label.className = 'sr-only';
    label.textContent = 'Search global cities';

    this.inputEl = document.createElement('input');
    this.inputEl.id = 'location-search-input';
    this.inputEl.type = 'text';
    this.inputEl.className = 'search-input';
    this.inputEl.placeholder = 'Search city, region, or country...';
    this.inputEl.autocomplete = 'off';
    this.inputEl.spellcheck = false;
    this.inputEl.setAttribute('aria-autocomplete', 'list');
    this.inputEl.setAttribute('aria-controls', 'locations-list-region');

    this.shortcutHintEl = document.createElement('span');
    this.shortcutHintEl.className = 'search-shortcut-hint';
    this.shortcutHintEl.setAttribute('aria-hidden', 'true');
    this.shortcutHintEl.textContent = '/';

    this.clearBtnEl = document.createElement('button');
    this.clearBtnEl.type = 'button';
    this.clearBtnEl.className = 'search-clear-btn';
    this.clearBtnEl.hidden = true;
    this.clearBtnEl.setAttribute('aria-label', 'Clear search query');
    this.clearBtnEl.append(renderIconElement('close', { size: 14, strokeWidth: 2 }));

    form.append(searchIcon, label, this.inputEl, this.shortcutHintEl, this.clearBtnEl);

    this.popoverEl = document.createElement('div');
    this.popoverEl.className = 'search-popover glass-popover';
    this.popoverEl.dataset.open = 'false';

    this.listContainerEl = document.createElement('div');
    this.listContainerEl.id = 'locations-list-region';
    this.listContainerEl.className = 'locations-list-wrap';
    this.listContainerEl.setAttribute('aria-live', 'polite');

    this.popoverEl.append(this.listContainerEl);
    this.searchRootEl.append(form, this.popoverEl);

    const actionsCluster = document.createElement('div');
    actionsCluster.className = 'command-actions';

    this.unitSwitchEl = document.createElement('div');
    this.unitSwitchEl.className = 'unit-switch';
    this.unitSwitchEl.setAttribute('role', 'group');
    this.unitSwitchEl.setAttribute('aria-label', 'Temperature unit');

    const unitThumb = document.createElement('span');
    unitThumb.className = 'unit-switch__thumb';
    unitThumb.setAttribute('aria-hidden', 'true');

    this.unitCelsiusBtn = document.createElement('button');
    this.unitCelsiusBtn.type = 'button';
    this.unitCelsiusBtn.className = 'unit-btn';
    this.unitCelsiusBtn.textContent = '°C';
    this.unitCelsiusBtn.setAttribute('aria-label', 'Display temperatures in Celsius');
    this.unitCelsiusBtn.addEventListener('click', () => this.callbacks.onUnitSelect('celsius'));

    this.unitFahrenheitBtn = document.createElement('button');
    this.unitFahrenheitBtn.type = 'button';
    this.unitFahrenheitBtn.className = 'unit-btn';
    this.unitFahrenheitBtn.textContent = '°F';
    this.unitFahrenheitBtn.setAttribute('aria-label', 'Display temperatures in Fahrenheit');
    this.unitFahrenheitBtn.addEventListener('click', () =>
      this.callbacks.onUnitSelect('fahrenheit'),
    );

    this.unitSwitchEl.append(unitThumb, this.unitCelsiusBtn, this.unitFahrenheitBtn);

    this.locateBtn = document.createElement('button');
    this.locateBtn.type = 'button';
    this.locateBtn.className = 'action-pill-btn control-capsule';
    this.locateBtn.title = 'Use current location';
    this.locateBtn.setAttribute('aria-label', 'Use my current location');
    this.locateBtn.append(renderIconElement('locate', { size: 15, strokeWidth: 1.9 }));
    const locateText = document.createElement('span');
    locateText.className = 'action-pill-btn__label';
    locateText.textContent = 'Locate';
    this.locateBtn.append(locateText);
    this.locateBtn.addEventListener('click', () => this.callbacks.onLocateClick());

    this.refreshBtn = document.createElement('button');
    this.refreshBtn.type = 'button';
    this.refreshBtn.className = 'action-pill-btn action-pill-btn--icon control-capsule';
    this.refreshBtn.title = 'Refresh weather';
    this.refreshBtn.setAttribute('aria-label', 'Refresh weather data');
    this.refreshBtn.append(renderIconElement('refresh', { size: 15, strokeWidth: 1.9 }));
    this.refreshBtn.addEventListener('click', () => this.callbacks.onRefreshClick());

    actionsCluster.append(this.unitSwitchEl, this.locateBtn, this.refreshBtn);

    this.element.append(brandWrap, this.searchRootEl, actionsCluster);
    this.bindEvents(form);
  }

  public focusInput(): void {
    this.callbacks.onSetSearchOpen(true);
    this.inputEl.focus();
  }

  public destroy(): void {
    document.removeEventListener('pointerdown', this.handleOutsidePointerDown);
    document.removeEventListener('keydown', this.handleGlobalShortcut);
  }

  public update(state: AppState): void {
    if (this.inputEl.value !== state.searchQuery) {
      this.inputEl.value = state.searchQuery;
    }

    const hasQuery = state.searchQuery.length > 0;
    this.clearBtnEl.hidden = !hasQuery;
    this.shortcutHintEl.hidden = hasQuery || state.isSearchOpen;

    this.popoverEl.dataset.open = String(state.isSearchOpen);
    this.inputEl.setAttribute('aria-expanded', String(state.isSearchOpen));

    const isCelsius = state.unit === 'celsius';
    this.unitSwitchEl.dataset.unit = state.unit;
    this.unitCelsiusBtn.classList.toggle('is-active', isCelsius);
    this.unitCelsiusBtn.setAttribute('aria-pressed', String(isCelsius));
    this.unitFahrenheitBtn.classList.toggle('is-active', !isCelsius);
    this.unitFahrenheitBtn.setAttribute('aria-pressed', String(!isCelsius));

    this.refreshBtn.classList.toggle('is-spinning', state.status === 'loading');
    this.refreshBtn.disabled = state.status === 'loading';
    this.locateBtn.disabled = state.isLocatingUser;
    this.locateBtn.classList.toggle('is-busy', state.isLocatingUser);

    this.renderPopoverContent(state);
  }

  private bindEvents(form: HTMLFormElement): void {
    this.inputEl.addEventListener('focus', () => {
      this.callbacks.onSetSearchOpen(true);
    });

    this.inputEl.addEventListener('input', () => {
      this.callbacks.onQueryChange(this.inputEl.value);
    });

    this.inputEl.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.callbacks.onMoveHighlight(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.callbacks.onMoveHighlight(-1);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        if (this.inputEl.value.length > 0) {
          this.callbacks.onClearSearch();
        } else {
          this.callbacks.onSetSearchOpen(false);
          this.inputEl.blur();
        }
      }
    });

    this.clearBtnEl.addEventListener('click', () => {
      this.callbacks.onClearSearch();
      this.inputEl.focus();
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.inputEl.value.trim().length === 0) {
        this.inputEl.focus();
        return;
      }
      this.callbacks.onSubmitSearch(true);
    });

    document.addEventListener('pointerdown', this.handleOutsidePointerDown);
    document.addEventListener('keydown', this.handleGlobalShortcut);
  }

  private readonly handleOutsidePointerDown = (event: PointerEvent): void => {
    const target = event.target as Node | null;
    if (target && !this.searchRootEl.contains(target)) {
      this.callbacks.onSetSearchOpen(false);
    }
  };

  private readonly handleGlobalShortcut = (event: KeyboardEvent): void => {
    if (
      event.key === '/' &&
      document.activeElement !== this.inputEl &&
      !(document.activeElement instanceof HTMLInputElement) &&
      !(document.activeElement instanceof HTMLTextAreaElement)
    ) {
      event.preventDefault();
      this.focusInput();
    }
  };

  private renderPopoverContent(state: AppState): void {
    this.listContainerEl.replaceChildren();

    if (state.searchStatus === 'searching') {
      const loadingRow = document.createElement('div');
      loadingRow.className = 'search-feedback search-feedback--loading';
      loadingRow.append(
        renderIconElement('loader', { size: 15, strokeWidth: 1.9, className: 'icon-spin' }),
      );
      const label = document.createElement('span');
      label.textContent = 'Searching worldwide locations...';
      loadingRow.append(label);
      this.listContainerEl.append(loadingRow);
      return;
    }

    if (state.searchStatus === 'empty' || state.searchStatus === 'error') {
      const feedback = document.createElement('div');
      feedback.className = 'search-feedback';

      const msg = document.createElement('p');
      msg.className = 'search-feedback__text';
      msg.textContent = state.searchErrorMessage ?? 'No matching cities found.';

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'text-link-btn';
      resetBtn.textContent = 'Clear search';
      resetBtn.addEventListener('click', () => {
        this.callbacks.onClearSearch();
        this.inputEl.focus();
      });

      feedback.append(msg, resetBtn);
      this.listContainerEl.append(feedback);
      return;
    }

    if (state.searchStatus === 'results' && state.searchResults.length > 0) {
      const groupTitle = document.createElement('div');
      groupTitle.className = 'popover-group-label';
      groupTitle.textContent = 'Matching Locations';

      const list = document.createElement('ul');
      list.className = 'location-list location-list--results';
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', 'Matching cities');

      state.searchResults.forEach((loc, index) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        const isHighlighted = index === state.highlightedResultIndex;
        li.setAttribute('aria-selected', String(isHighlighted));

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'location-item-btn';
        if (isHighlighted) {
          btn.classList.add('is-highlighted');
        }

        const textStack = document.createElement('span');
        textStack.className = 'location-item-btn__stack';

        const citySpan = document.createElement('span');
        citySpan.className = 'location-item-btn__name';
        citySpan.textContent = loc.name;

        const regionSpan = document.createElement('span');
        regionSpan.className = 'location-item-btn__region';
        regionSpan.textContent = formatRegionCountry(loc);

        textStack.append(citySpan, regionSpan);

        const badgeStack = document.createElement('span');
        badgeStack.className = 'location-item-btn__badges';

        if (loc.countryCode) {
          const codeBadge = document.createElement('span');
          codeBadge.className = 'location-code-pill';
          codeBadge.textContent = loc.countryCode;
          badgeStack.append(codeBadge);
        }

        const coordSpan = document.createElement('span');
        coordSpan.className = 'location-coords';
        coordSpan.textContent = formatCoordinatesBadge(loc.latitude, loc.longitude);
        badgeStack.append(coordSpan);

        btn.append(textStack, badgeStack);
        btn.addEventListener('click', () => {
          this.callbacks.onSelectLocation(loc);
        });

        li.append(btn);
        list.append(li);
      });

      this.listContainerEl.append(groupTitle, list);
      return;
    }

    const groupTitle = document.createElement('div');
    groupTitle.className = 'popover-group-label';
    groupTitle.textContent = 'Recent Locations';
    this.listContainerEl.append(groupTitle);

    if (state.recentLocations.length === 0) {
      const emptyRecent = document.createElement('p');
      emptyRecent.className = 'recent-empty-note';
      emptyRecent.textContent = 'Cities you search and select will appear here.';
      this.listContainerEl.append(emptyRecent);
      return;
    }

    const list = document.createElement('ul');
    list.className = 'location-list';
    list.setAttribute('aria-label', 'Recent locations');

    for (const loc of state.recentLocations) {
      const li = document.createElement('li');
      li.className = 'recent-item-row';
      const isCurrent = areSameLocations(loc, state.activeLocation);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'location-item-btn';
      if (isCurrent) {
        btn.classList.add('is-current');
        btn.setAttribute('aria-current', 'true');
      }

      const textStack = document.createElement('span');
      textStack.className = 'location-item-btn__stack';

      const citySpan = document.createElement('span');
      citySpan.className = 'location-item-btn__name';
      citySpan.textContent = loc.name;

      const regionSpan = document.createElement('span');
      regionSpan.className = 'location-item-btn__region';
      regionSpan.textContent = formatRegionCountry(loc);

      textStack.append(citySpan, regionSpan);

      const badgeStack = document.createElement('span');
      badgeStack.className = 'location-item-btn__badges';
      if (loc.countryCode) {
        const codeBadge = document.createElement('span');
        codeBadge.className = 'location-code-pill';
        codeBadge.textContent = loc.countryCode;
        badgeStack.append(codeBadge);
      }

      btn.append(textStack, badgeStack);
      btn.addEventListener('click', () => {
        this.callbacks.onSelectLocation(loc);
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'recent-remove-btn';
      removeBtn.setAttribute('aria-label', `Remove ${loc.name} from recent locations`);
      removeBtn.append(renderIconElement('close', { size: 13, strokeWidth: 1.9 }));
      removeBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.callbacks.onRemoveRecent(loc.id);
      });

      li.append(btn, removeBtn);
      list.append(li);
    }

    this.listContainerEl.append(list);
  }
}
