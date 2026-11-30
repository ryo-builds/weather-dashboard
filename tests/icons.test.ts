import { describe, expect, it } from 'vitest';
import { renderIconElement } from '../src/components/icons';

describe('Lucide icons renderer', () => {
  it('renders valid SVG elements with expected viewBox, dimensions, and child vector nodes', () => {
    const svg = renderIconElement('cloud-rain', {
      size: 38,
      strokeWidth: 1.55,
      className: 'test-weather-icon',
    });

    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('width')).toBe('38');
    expect(svg.getAttribute('height')).toBe('38');
    expect(svg.getAttribute('class')).toBe('test-weather-icon');
    expect(svg.children.length).toBeGreaterThan(0);
  });
});
