import './styles/tokens.css';
import './styles/materials.css';
import './styles/layout.css';
import './styles/components.css';

import { DailyForecast } from './components/DailyForecast';
import { HeroCanvas } from './components/HeroCanvas';
import { HourlyChart } from './components/HourlyChart';
import { SearchPanel } from './components/SearchPanel';
import { StatusBanner } from './components/StatusBanner';
import { WeatherDetails } from './components/WeatherDetails';
import { WeatherStore } from './state/store';

function mountApplication(root: HTMLElement): void {
  const store = new WeatherStore();

  const shell = document.createElement('main');
  shell.id = 'top';
  shell.className = 'dashboard-shell';

  const searchPanel = new SearchPanel({
    onQueryChange: (query) => store.updateSearchQuery(query),
    onSubmitSearch: (selectFirstIfReady) => {
      void store.submitSearch(selectFirstIfReady);
    },
    onClearSearch: () => store.clearSearch(),
    onSetSearchOpen: (open) => store.setSearchOpen(open),
    onMoveHighlight: (delta) => store.moveSearchHighlight(delta),
    onSelectLocation: (location) => {
      void store.selectLocation(location);
    },
    onRemoveRecent: (locationId) => store.removeRecentLocation(locationId),
    onUnitSelect: (unit) => store.setUnit(unit),
    onLocateClick: () => store.useBrowserGeolocation(),
    onRefreshClick: () => {
      void store.retryWeather();
    },
  });

  const statusBanner = new StatusBanner({
    onRetry: () => {
      void store.retryWeather();
    },
  });

  const heroCanvas = new HeroCanvas({
    onRetryClick: () => {
      void store.retryWeather();
    },
  });

  const grid = document.createElement('div');
  grid.className = 'dashboard-grid';

  const hourlyChart = new HourlyChart({
    onMetricChange: (metric) => store.setHourlyMetric(metric),
  });

  const weatherDetails = new WeatherDetails();
  const dailyForecast = new DailyForecast();

  grid.append(hourlyChart.element, weatherDetails.element, dailyForecast.element);
  shell.append(searchPanel.element, statusBanner.element, heroCanvas.element, grid);
  root.replaceChildren(shell);

  const syncUi = (): void => {
    const state = store.getState();
    searchPanel.update(state);
    statusBanner.update(state);
    heroCanvas.update(state);
    hourlyChart.update(state);
    weatherDetails.update(state);
    dailyForecast.update(state);
  };

  store.subscribe(syncUi);
  syncUi();

  void store.initialize();
}

const appRoot = document.querySelector<HTMLElement>('#app');
if (!appRoot) {
  throw new Error('Root #app container was not found in index.html.');
}

mountApplication(appRoot);
