export interface EventCategory {
  id: string;
  title: string;
}

export interface EventSource {
  id: string;
  url: string;
}

export interface EventPoint {
  date: string;
  longitude: number;
  latitude: number;
  magnitudeValue?: number;
  magnitudeUnit?: string;
}

export interface NaturalEvent {
  id: string;
  title: string;
  description: string | null;
  status: 'open' | 'closed';
  category: EventCategory;
  sources: EventSource[];
  latest: EventPoint;
  track: EventPoint[];
}

export interface WatchlistItem {
  id: string;
  title: string;
  categoryId: string;
  categoryTitle: string;
  longitude: number;
  latitude: number;
  date: string;
}
