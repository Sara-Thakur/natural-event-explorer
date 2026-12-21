import {
  CloudLightning,
  Droplets,
  Flame,
  Globe,
  Mountain,
  Snowflake,
  Wind,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryStyle {
  Icon: LucideIcon;
  hex: string;
  inkHex: string;
  textClass: string;
}

const CATEGORY_MAP: Record<string, CategoryStyle> = {
  severeStorms: { Icon: CloudLightning, hex: '#b9e2df', inkHex: '#1f5e5b', textClass: 'text-[#1f5e5b]' },
  wildfires: { Icon: Flame, hex: '#f0b865', inkHex: '#9e5b10', textClass: 'text-[#9e5b10]' },
  volcanoes: { Icon: Mountain, hex: '#df6f6f', inkHex: '#9e2a2b', textClass: 'text-[#9e2a2b]' },
  seaLakeIce: { Icon: Snowflake, hex: '#f6f1e7', inkHex: '#316a6e', textClass: 'text-[#316a6e]' },
  floods: { Icon: Droplets, hex: '#7abfb8', inkHex: '#1d5652', textClass: 'text-[#1d5652]' },
  dustHaze: { Icon: Wind, hex: '#d9be83', inkHex: '#735822', textClass: 'text-[#735822]' },
};

const DEFAULT_STYLE: CategoryStyle = {
  Icon: Globe,
  hex: '#b3aa99',
  inkHex: '#595348',
  textClass: 'text-[#595348]',
};

export function getCategoryStyle(categoryId: string): CategoryStyle {
  return CATEGORY_MAP[categoryId] ?? DEFAULT_STYLE;
}

export function formatCoords(lat: number, lon: number): string {
  const latLabel = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonLabel = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latLabel}, ${lonLabel}`;
}

export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatEventTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }) + ' UTC';
}

export function formatRelativeDays(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return '';
  const diffHours = Math.round((Date.now() - timestamp) / (1000 * 60 * 60));
  if (diffHours < 0) return 'Upcoming';
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
}
