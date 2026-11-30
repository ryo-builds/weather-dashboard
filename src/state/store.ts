import { REVERSE_GEOCODE_FALLBACK_NAME, SEARCH_DEBOUNCE_MS } from '../config/constants';
import { fetchCityVisualAsset } from '../services/cityImageService';
import { searchLocations } from '../services/geocodingService';
import {
  areSameLocations,
  loadPreferences,
  savePreferences,
  upsertRecentLocations,
} from '../services/storageService';
import { fetchWeatherForLocation } from '../services/weatherService';
import {
  ApiError,
  type AppState,
  type HourlyMetric,
  type LocationItem,
  type TemperatureUnit,
} from '../types/weather';
import { debounce, type DebouncedFunction } from '../utils/debounce';

export type StateListener = (state: AppState, prevState: AppState) => void;

export class WeatherStore {
  private state: AppState;
  private readonly listeners = new Set<StateListener>();

  private weatherAbortController: AbortController | null = null;
  private cityAssetAbortController: AbortController | null = null;
  private searchAbortController: AbortController | null = null;
  private weatherRequestId = 0;
  private cityAssetRequestId = 0;
  private searchRequestId = 0;
  private lastSearchedQuery = '';
  private readonly debouncedSearch: DebouncedFunction<[string]>;

  public constructor() {
    const prefs = loadPreferences();
    this.state = {
      status: 'idle',
      weather: null,
      cityAsset: null,
      errorMessage: null,
      errorKind: null,
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
      unit: prefs.unit,
      hourlyMetric: prefs.hourlyMetric,
      activeLocation: prefs.activeLocation,
      recentLocations: prefs.recentLocations,
      searchQuery: '',
      searchStatus: 'idle',
      searchResults: [],
      searchErrorMessage: null,
      highlightedResultIndex: -1,
      isSearchOpen: false,
      isLocatingUser: false,
    };

    this.debouncedSearch = debounce((query: string) => {
      void this.executeSearch(query);
    }, SEARCH_DEBOUNCE_MS);
  }

  public getState(): AppState {
    return this.state;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async initialize(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
    }
    await this.loadWeatherForLocation(this.state.activeLocation, false);
  }

  public destroy(): void {
    this.debouncedSearch.cancel();
    this.weatherAbortController?.abort();
    this.cityAssetAbortController?.abort();
    this.searchAbortController?.abort();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
    }
    this.listeners.clear();
  }

  public setSearchOpen(isOpen: boolean): void {
    if (this.state.isSearchOpen === isOpen) {
      return;
    }
    this.setState({ isSearchOpen: isOpen });
  }

  public setUnit(unit: TemperatureUnit): void {
    if (this.state.unit === unit) {
      return;
    }
    this.setState({ unit });
    this.persistCurrentPreferences();
  }

  public toggleUnit(): void {
    this.setUnit(this.state.unit === 'celsius' ? 'fahrenheit' : 'celsius');
  }

  public setHourlyMetric(hourlyMetric: HourlyMetric): void {
    if (this.state.hourlyMetric === hourlyMetric) {
      return;
    }
    this.setState({ hourlyMetric });
    this.persistCurrentPreferences();
  }

  public updateSearchQuery(rawQuery: string): void {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) {
      this.debouncedSearch.cancel();
      this.searchAbortController?.abort();
      this.searchRequestId += 1;
      this.lastSearchedQuery = '';
      this.setState({
        searchQuery: rawQuery,
        searchStatus: 'idle',
        searchResults: [],
        searchErrorMessage: null,
        highlightedResultIndex: -1,
        isSearchOpen: true,
      });
      return;
    }

    this.setState({
      searchQuery: rawQuery,
      searchStatus: 'searching',
      searchErrorMessage: null,
      isSearchOpen: true,
    });
    this.debouncedSearch(trimmed);
  }

  public async submitSearch(selectFirstIfReady = false): Promise<void> {
    const trimmed = this.state.searchQuery.trim();
    if (trimmed.length === 0) {
      this.setState({ isSearchOpen: true });
      return;
    }

    if (trimmed.length < 2) {
      this.setState({
        searchStatus: 'empty',
        searchResults: [],
        searchErrorMessage: 'Enter at least 2 characters to search for a city.',
        highlightedResultIndex: -1,
        isSearchOpen: true,
      });
      return;
    }

    this.debouncedSearch.cancel();

    const resultsAlreadyMatch =
      this.lastSearchedQuery.toLowerCase() === trimmed.toLowerCase() &&
      this.state.searchStatus === 'results' &&
      this.state.searchResults.length > 0;

    if (resultsAlreadyMatch && selectFirstIfReady) {
      const index = this.state.highlightedResultIndex >= 0 ? this.state.highlightedResultIndex : 0;
      const chosen = this.state.searchResults[index];
      if (chosen) {
        await this.selectLocation(chosen);
        return;
      }
    }

    await this.executeSearch(trimmed);

    if (
      selectFirstIfReady &&
      this.state.searchStatus === 'results' &&
      this.state.searchResults.length > 0
    ) {
      const index = this.state.highlightedResultIndex >= 0 ? this.state.highlightedResultIndex : 0;
      const chosen = this.state.searchResults[index];
      if (chosen) {
        await this.selectLocation(chosen);
      }
    }
  }

  public moveSearchHighlight(delta: 1 | -1): void {
    const count = this.state.searchResults.length;
    if (count === 0) {
      return;
    }
    const current = this.state.highlightedResultIndex;
    const next = current < 0 ? (delta > 0 ? 0 : count - 1) : (current + delta + count) % count;
    this.setState({ highlightedResultIndex: next });
  }

  public clearSearch(): void {
    this.debouncedSearch.cancel();
    this.searchAbortController?.abort();
    this.searchRequestId += 1;
    this.lastSearchedQuery = '';
    this.setState({
      searchQuery: '',
      searchStatus: 'idle',
      searchResults: [],
      searchErrorMessage: null,
      highlightedResultIndex: -1,
    });
  }

  public async selectLocation(location: LocationItem): Promise<void> {
    this.debouncedSearch.cancel();
    this.searchAbortController?.abort();
    this.searchRequestId += 1;
    this.lastSearchedQuery = '';

    const isSame = areSameLocations(this.state.activeLocation, location);
    const updatedRecents = upsertRecentLocations(this.state.recentLocations, location);

    this.setState({
      activeLocation: location,
      cityAsset: isSame ? this.state.cityAsset : null,
      recentLocations: updatedRecents,
      searchQuery: '',
      searchStatus: 'idle',
      searchResults: [],
      searchErrorMessage: null,
      highlightedResultIndex: -1,
      isSearchOpen: false,
    });

    this.persistCurrentPreferences();
    await this.loadWeatherForLocation(location, true);
  }

  public removeRecentLocation(locationId: string): void {
    const filtered = this.state.recentLocations.filter((loc) => loc.id !== locationId);
    this.setState({ recentLocations: filtered });
    this.persistCurrentPreferences();
  }

  public async retryWeather(): Promise<void> {
    await this.loadWeatherForLocation(this.state.activeLocation, true);
  }

  public useBrowserGeolocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.setState({
        errorMessage: 'Geolocation is not supported in this browser.',
        errorKind: 'invalid-data',
      });
      return;
    }

    this.setState({ isLocatingUser: true, errorMessage: null });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Number(position.coords.latitude.toFixed(4));
        const longitude = Number(position.coords.longitude.toFixed(4));
        const geoLocation: LocationItem = {
          id: `geo:${latitude},${longitude}`,
          name: REVERSE_GEOCODE_FALLBACK_NAME,
          country: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
          latitude,
          longitude,
        };
        this.setState({ isLocatingUser: false });
        void this.selectLocation(geoLocation);
      },
      (geoError) => {
        const message =
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Location permission was denied. Search for any city manually instead.'
            : 'Unable to determine your current location. Search for a city instead.';
        this.setState({
          isLocatingUser: false,
          isSearchOpen: true,
          searchErrorMessage: message,
          searchStatus: 'error',
        });
      },
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 300_000 },
    );
  }

  private async executeSearch(trimmedQuery: string): Promise<void> {
    this.searchAbortController?.abort();
    const controller = new AbortController();
    this.searchAbortController = controller;
    const currentRequestId = ++this.searchRequestId;

    this.setState({
      searchStatus: 'searching',
      searchErrorMessage: null,
      isSearchOpen: true,
    });

    try {
      const results = await searchLocations(trimmedQuery, controller.signal);

      if (currentRequestId !== this.searchRequestId) {
        return;
      }

      this.lastSearchedQuery = trimmedQuery;

      if (results.length === 0) {
        this.setState({
          searchStatus: 'empty',
          searchResults: [],
          searchErrorMessage: `No locations found matching "${trimmedQuery}".`,
          highlightedResultIndex: -1,
        });
        return;
      }

      this.setState({
        searchStatus: 'results',
        searchResults: results,
        searchErrorMessage: null,
        highlightedResultIndex: 0,
      });
    } catch (error: unknown) {
      if (currentRequestId !== this.searchRequestId) {
        return;
      }
      if (error instanceof ApiError && error.kind === 'aborted') {
        return;
      }
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not search cities right now. Please try again.';
      this.setState({
        searchStatus: 'error',
        searchResults: [],
        searchErrorMessage: message,
        highlightedResultIndex: -1,
      });
    }
  }

  private async loadWeatherForLocation(
    location: LocationItem,
    preservePreviousWeatherWhileLoading: boolean,
  ): Promise<void> {
    this.weatherAbortController?.abort();
    const controller = new AbortController();
    this.weatherAbortController = controller;
    const currentRequestId = ++this.weatherRequestId;

    const keepWeather =
      preservePreviousWeatherWhileLoading &&
      this.state.weather !== null &&
      areSameLocations(this.state.weather.location, location);

    this.setState({
      status: 'loading',
      weather: keepWeather ? this.state.weather : null,
      errorMessage: null,
      errorKind: null,
    });

    // Trigger non-blocking verified city photography lookup in parallel
    void this.loadCityAsset(location);

    try {
      const weatherData = await fetchWeatherForLocation(location, controller.signal);

      if (currentRequestId !== this.weatherRequestId) {
        return;
      }

      const enrichedLocation: LocationItem = {
        ...location,
        timezone: weatherData.timezone,
      };

      const updatedRecents = this.state.recentLocations.map((item) =>
        areSameLocations(item, enrichedLocation) ? enrichedLocation : item,
      );

      this.setState({
        status: 'ready',
        weather: weatherData,
        activeLocation: enrichedLocation,
        recentLocations: updatedRecents,
        errorMessage: null,
        errorKind: null,
        isOffline: false,
      });
      this.persistCurrentPreferences();
    } catch (error: unknown) {
      if (currentRequestId !== this.weatherRequestId) {
        return;
      }
      if (error instanceof ApiError && error.kind === 'aborted') {
        return;
      }

      const apiErr =
        error instanceof ApiError
          ? error
          : new ApiError('Unexpected error while fetching weather data.', 'network');

      this.setState({
        status: 'error',
        errorMessage: apiErr.message,
        errorKind: apiErr.kind,
        isOffline: apiErr.kind === 'offline' || this.state.isOffline,
      });
    }
  }

  private async loadCityAsset(location: LocationItem): Promise<void> {
    this.cityAssetAbortController?.abort();
    const controller = new AbortController();
    this.cityAssetAbortController = controller;
    const reqId = ++this.cityAssetRequestId;

    const asset = await fetchCityVisualAsset(location, controller.signal);
    if (reqId !== this.cityAssetRequestId || controller.signal.aborted) {
      return;
    }

    this.setState({ cityAsset: asset });
  }

  private persistCurrentPreferences(): void {
    savePreferences({
      unit: this.state.unit,
      activeLocation: this.state.activeLocation,
      recentLocations: this.state.recentLocations,
      hourlyMetric: this.state.hourlyMetric,
    });
  }

  private readonly handleOnline = (): void => {
    this.setState({ isOffline: false });
    if (this.state.status === 'error') {
      void this.retryWeather();
    }
  };

  private readonly handleOffline = (): void => {
    this.setState({ isOffline: true });
  };

  private setState(partial: Partial<AppState>): void {
    const prevState = this.state;
    this.state = { ...prevState, ...partial };
    for (const listener of this.listeners) {
      listener(this.state, prevState);
    }
  }
}
