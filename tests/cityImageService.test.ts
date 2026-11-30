import { describe, expect, it } from 'vitest';
import {
  buildWikiCandidateTitles,
  extractValidCityAsset,
  isWithinCoordinateProximity,
} from '../src/services/cityImageService';
import type { LocationItem } from '../src/types/weather';

const LONDON_UK: LocationItem = {
  id: '2643743',
  name: 'London',
  admin1: 'England',
  country: 'United Kingdom',
  countryCode: 'GB',
  latitude: 51.5085,
  longitude: -0.1257,
};

const LONDON_CANADA: LocationItem = {
  id: '6058560',
  name: 'London',
  admin1: 'Ontario',
  country: 'Canada',
  countryCode: 'CA',
  latitude: 42.9834,
  longitude: -81.233,
};

describe('cityImageService coordinate & asset validation', () => {
  it('prioritizes region-qualified titles for North American cities to avoid collisions', () => {
    expect(buildWikiCandidateTitles(LONDON_CANADA)[0]).toBe('London, Ontario');
    expect(buildWikiCandidateTitles(LONDON_UK)[0]).toBe('London');
  });

  it('verifies coordinate proximity so another city with the same name is never misattributed', () => {
    expect(
      isWithinCoordinateProximity(51.5072, -0.1275, LONDON_UK.latitude, LONDON_UK.longitude),
    ).toBe(true);
    expect(
      isWithinCoordinateProximity(
        51.5072,
        -0.1275,
        LONDON_CANADA.latitude,
        LONDON_CANADA.longitude,
      ),
    ).toBe(false);

    const ukWikiSummary = {
      type: 'standard',
      title: 'London',
      description: 'Capital and largest city of the United Kingdom',
      coordinates: { lat: 51.5072, lon: -0.1275 },
      thumbnail: {
        source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/london_skyline.jpg',
        width: 960,
        height: 600,
      },
      content_urls: {
        desktop: { page: 'https://en.wikipedia.org/wiki/London' },
      },
    };

    expect(extractValidCityAsset(ukWikiSummary, LONDON_UK)).toEqual({
      imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/london_skyline.jpg',
      attributionLabel: 'London · Wikimedia',
      attributionUrl: 'https://en.wikipedia.org/wiki/London',
      description: 'Capital and largest city of the United Kingdom',
    });

    // Rejects UK photo when user selected London, Ontario, Canada
    expect(extractValidCityAsset(ukWikiSummary, LONDON_CANADA)).toBeNull();
  });

  it('rejects flags, coats of arms, SVGs, and disambiguation summaries', () => {
    const coatOfArmsSummary = {
      type: 'standard',
      title: 'London',
      coordinates: { lat: 51.5072, lon: -0.1275 },
      thumbnail: {
        source: 'https://upload.wikimedia.org/Coat_of_arms_of_London.svg',
        width: 800,
        height: 600,
      },
    };

    expect(extractValidCityAsset(coatOfArmsSummary, LONDON_UK)).toBeNull();
  });
});
