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
  severeStorms: { Icon: CloudLightning, hex: '#0284C7', textClass: 'text-sky-700' },
  wildfires: { Icon: Flame, hex: '#EA580C', textClass: 'text-orange-700' },
  volcanoes: { Icon: Mountain, hex: '#DC2626', textClass: 'text-red-700' },
  seaLakeIce: { Icon: Snowflake, hex: '#0891B2', textClass: 'text-cyan-700' },
  floods: { Icon: Droplets, hex: '#2563EB', textClass: 'text-blue-700' },
  dustHaze: { Icon: Wind, hex: '#D97706', textClass: 'text-amber-700' },
};

const DEFAULT_STYLE: CategoryStyle = {
  Icon: Globe,
  hex: '#475569',
  textClass: 'text-slate-700',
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

export function formatRelativeDays(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return '';
  const diffHours = Math.round((Date.now() - timestamp) / (1000 * 60 * 60));
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
}
