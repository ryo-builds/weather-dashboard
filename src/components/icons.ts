import {
  AlertCircle,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  createElement,
  Droplets,
  Eye,
  Gauge,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  WifiOff,
  Wind,
  X,
  type IconNode,
  type SVGProps,
} from 'lucide';
import type { WeatherIconName } from '../types/weather';

export type UiIconName =
  | WeatherIconName
  | 'search'
  | 'locate'
  | 'refresh'
  | 'close'
  | 'loader'
  | 'alert'
  | 'offline'
  | 'pin'
  | 'wind'
  | 'droplets'
  | 'thermometer'
  | 'gauge'
  | 'compass'
  | 'eye'
  | 'sunrise'
  | 'sunset';

const ICON_MAP: Record<UiIconName, IconNode> = {
  sun: Sun,
  moon: Moon,
  'cloud-sun': CloudSun,
  'cloud-moon': CloudMoon,
  cloud: Cloud,
  'cloud-fog': CloudFog,
  'cloud-drizzle': CloudDrizzle,
  'cloud-rain': CloudRain,
  'cloud-snow': CloudSnow,
  'cloud-lightning': CloudLightning,
  search: Search,
  locate: LocateFixed,
  refresh: RefreshCw,
  close: X,
  loader: LoaderCircle,
  alert: AlertCircle,
  offline: WifiOff,
  pin: MapPin,
  wind: Wind,
  droplets: Droplets,
  thermometer: Thermometer,
  gauge: Gauge,
  compass: Compass,
  eye: Eye,
  sunrise: Sunrise,
  sunset: Sunset,
};

export interface IconRenderOptions {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Renders a crisp inline SVG element from Lucide's official tree-shakeable icon definitions.
 */
export function renderIconElement(name: UiIconName, options: IconRenderOptions = {}): SVGElement {
  const { size = 20, strokeWidth = 1.75, className } = options;
  const iconNode = ICON_MAP[name];
  const attrs: SVGProps = {
    xmlns: 'http://www.w3.org/2000/svg',
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': strokeWidth,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };
  if (className) {
    attrs.class = className;
  }
  return createElement(['svg', attrs, iconNode]);
}

export function renderIconMarkup(name: UiIconName, options: IconRenderOptions = {}): string {
  return renderIconElement(name, options).outerHTML;
}
