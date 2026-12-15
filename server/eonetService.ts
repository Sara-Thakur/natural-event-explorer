import type { EventPoint, EventSource, NaturalEvent } from '../src/types/eonet.ts';

const EONET_EVENTS_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events';

interface RawGeometry {
  date?: string;
  type?: string;
  coordinates?: unknown;
  magnitudeValue?: number | null;
  magnitudeUnit?: string | null;
}

interface RawEvent {
  id: string;
  title: string;
  description?: string | null;
  closed?: string | null;
  categories?: Array<{ id: string; title: string }>;
  sources?: Array<{ id: string; url: string }>;
  geometry?: RawGeometry[];
}

function sanitizeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractCoordinates(geometry: RawGeometry): [number, number] | null {
  const coords = geometry.coordinates;
  if (!Array.isArray(coords)) return null;

  if (geometry.type === 'Point' && coords.length >= 2) {
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      return [lon, lat];
    }
  }

  if (geometry.type === 'Polygon' && Array.isArray(coords[0])) {
    const ring = coords[0] as unknown[];
    let sumLon = 0;
    let sumLat = 0;
    let count = 0;

    for (const pair of ring) {
      if (Array.isArray(pair) && pair.length >= 2) {
        const lon = Number(pair[0]);
        const lat = Number(pair[1]);
        if (Number.isFinite(lon) && Number.isFinite(lat)) {
          sumLon += lon;
          sumLat += lat;
          count += 1;
        }
      }
    }

    if (count > 0) {
      return [sumLon / count, sumLat / count];
    }
  }

  return null;
}

function normalizeEvent(raw: RawEvent): NaturalEvent | null {
  const track: EventPoint[] = [];

  for (const item of raw.geometry || []) {
    const pair = extractCoordinates(item);
    if (!pair || typeof item.date !== 'string') continue;

    track.push({
      date: item.date,
      longitude: pair[0],
      latitude: pair[1],
      magnitudeValue:
        typeof item.magnitudeValue === 'number' && Number.isFinite(item.magnitudeValue)
          ? item.magnitudeValue
          : undefined,
      magnitudeUnit:
        typeof item.magnitudeUnit === 'string' && item.magnitudeUnit.trim()
          ? item.magnitudeUnit.trim()
          : undefined,
    });
  }

  if (track.length === 0) return null;

  track.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const latest = track[track.length - 1];
  const primaryCategory = raw.categories?.[0] ?? { id: 'other', title: 'Natural Event' };

  const sources: EventSource[] = [];
  for (const src of raw.sources || []) {
    const safeUrl = sanitizeHttpUrl(src.url);
    if (safeUrl && typeof src.id === 'string') {
      sources.push({ id: src.id, url: safeUrl });
    }
  }

  return {
    id: raw.id,
    title: raw.title,
    description: raw.description ?? null,
    status: raw.closed ? 'closed' : 'open',
    category: {
      id: primaryCategory.id,
      title: primaryCategory.title,
    },
    sources,
    latest,
    track,
  };
}

export interface FetchEventsOptions {
  status?: 'open' | 'closed' | 'all';
  category?: string;
  limit?: number;
}

export async function fetchNaturalEvents(options: FetchEventsOptions = {}): Promise<NaturalEvent[]> {
  const status = options.status ?? 'open';
  const limit = Math.min(Math.max(options.limit ?? 36, 1), 60);

  const url = new URL(EONET_EVENTS_URL);
  url.searchParams.set('limit', String(limit));
  if (status !== 'all') {
    url.searchParams.set('status', status);
  }
  if (options.category && options.category !== 'all') {
    url.searchParams.set('category', options.category);
  }

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) {
    throw new Error(`NASA EONET responded with status ${response.status}`);
  }

  const payload = (await response.json()) as { events?: RawEvent[] };
  if (!Array.isArray(payload.events)) {
    throw new Error('Unexpected response structure from NASA EONET.');
  }

  const normalized: NaturalEvent[] = [];
  for (const raw of payload.events) {
    const parsed = normalizeEvent(raw);
    if (parsed) normalized.push(parsed);
  }

  normalized.sort(
    (a, b) => new Date(b.latest.date).getTime() - new Date(a.latest.date).getTime()
  );

  return normalized;
}
