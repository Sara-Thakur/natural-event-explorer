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
  textClass: string;
}

const CATEGORY_MAP: Record<string, CategoryStyle> = {
  severeStorms: { Icon: CloudLightning, hex: '#5BB5E5', textClass: 'text-[#6CC4F2]' },
  wildfires: { Icon: Flame, hex: '#F08A54', textClass: 'text-[#F59A69]' },
  volcanoes: { Icon: Mountain, hex: '#EA6D6B', textClass: 'text-[#F2817F]' },
  seaLakeIce: { Icon: Snowflake, hex: '#5AC8D4', textClass: 'text-[#6ED4DE]' },
  floods: { Icon: Droplets, hex: '#6EA2F0', textClass: 'text-[#84B3F7]' },
  dustHaze: { Icon: Wind, hex: '#E0B05B', textClass: 'text-[#E8BD70]' },
};

const DEFAULT_STYLE: CategoryStyle = {
  Icon: Globe,
  hex: '#B5C0CC',
  textClass: 'text-[#C4CED9]',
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
