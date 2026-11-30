# the.weather · Clean White Liquid-Glass Weather Dashboard

A crisp, light-first weather dashboard built with **HTML5**, **CSS3**, **strict TypeScript**, **Vite**, **Chart.js**, **Lucide Icons**, and the **Open-Meteo Weather & Geocoding APIs**.

Designed around a clean white and soft-neutral palette with differentiated liquid-glass surfaces, near-black typography, sharp verified city photography, and fast (`130-220ms`) responsive interactions.

---

## Key Features

- **Clean White Liquid-Glass Hierarchy**:
  - Pure white (`#ffffff`) and soft porcelain (`#f6f8fb`) surfaces with near-black (`#0b1220`) typography and restrained weather-specific accents.
  - Differentiated materials by hierarchy: transparent specular optical lens (`.glass-lens`, `10px` restrained blur) overlapping the city/sky stage, crisp structural white panels (`.surface-card`) for dense forecast data, reflective popover sheets (`.glass-popover`), and tactile sliding pill controls.
- **First-Viewport Complete Weather Information (`1440×900` Desktop & `390×844` Mobile)**:
  - **City Context**: City name, region/country, local date & time, plus coordinate-verified city photography from Wikipedia/Wikimedia with explicit attribution (or a clean light sky canvas fallback).
  - **Primary Weather**: Current temperature, weather condition, feels-like temperature, today's High & Low, precipitation probability, and Sunrise / Sunset.
  - **Hourly Forecast Studio**: Interactive `Chart.js` 24-hour trend (`Temperature` / `Precip %`) paired with an 8-slot 3-hour timeline strip showing both temperature and precipitation probability.
  - **6 Real Atmospheric Metrics**: Humidity, Wind (speed, direction & gusts), UV Index (WHO category), Visibility (`km` / `mi`), Pressure (`hPa`), and Sunrise & Sunset with calculated daylight duration.
  - **7-Day Forecast**: Weekly outlook with precipitation probability indicators and proportional temperature range bars.
- **Worldwide Search & Activity-Only Persistence**:
  - Debounced Open-Meteo Geocoding search with keyboard navigation (`/`, `ArrowUp`, `ArrowDown`, `Enter`, `Escape`), region/country/coordinate disambiguation, race-condition cancellation, and `localStorage` persistence for unit preferences and user-visited recent cities (zero hardcoded recents).

---

## Installation & Scripts

```bash
npm install
npm run dev
```

| Command             | Description                                                         |
| :------------------ | :------------------------------------------------------------------ |
| `npm run dev`       | Starts the Vite dev server (`http://127.0.0.1:5173`)                |
| `npm run build`     | Runs `tsc --noEmit` and builds production output into `dist/`       |
| `npm run preview`   | Serves the production build locally                                 |
| `npm run typecheck` | Runs strict TypeScript checks (`tsc --noEmit`)                      |
| `npm run test`      | Executes all Vitest unit and DOM integration tests                  |
| `npm run lint`      | Runs strict ESLint checks across `src/` and `tests/`                |
| `npm run format`    | Formats source, test, style, HTML, and Markdown files with Prettier |

---

## Architecture

- **Services**: [http.ts](src/services/http.ts), [weatherService.ts](src/services/weatherService.ts), [geocodingService.ts](src/services/geocodingService.ts), [cityImageService.ts](src/services/cityImageService.ts), [storageService.ts](src/services/storageService.ts)
- **State & Utilities**: [store.ts](src/state/store.ts), [units.ts](src/utils/units.ts), [dateTime.ts](src/utils/dateTime.ts), [weatherCodes.ts](src/utils/weatherCodes.ts)
- **Components**: [SearchPanel.ts](src/components/SearchPanel.ts), [HeroCanvas.ts](src/components/HeroCanvas.ts), [AtmosphereStage.ts](src/components/AtmosphereStage.ts), [HourlyChart.ts](src/components/HourlyChart.ts), [WeatherDetails.ts](src/components/WeatherDetails.ts), [DailyForecast.ts](src/components/DailyForecast.ts), [StatusBanner.ts](src/components/StatusBanner.ts)
- **Styles**: [tokens.css](src/styles/tokens.css), [materials.css](src/styles/materials.css), [layout.css](src/styles/layout.css), [components.css](src/styles/components.css)
