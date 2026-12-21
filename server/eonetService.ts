import type { EventPoint, EventSource, NaturalEvent } from '../src/types/eonet.ts';

const EONET_EVENTS_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events';
const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [500, 1400];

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

interface CacheEntry {
  events: NaturalEvent[];
  fetchedAt: number;
}

export interface FetchEventsOptions {
  status?: 'open' | 'closed' | 'all';
  category?: string;
  limit?: number;
  forceRefresh?: boolean;
}

export interface EventsResult {
  events: NaturalEvent[];
  fetchedAt: string;
  cached: boolean;
  stale: boolean;
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<EventsResult>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function safeTimestamp(isoString: string): number {
  const ts = new Date(isoString).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function isValidCoord(lon: number, lat: number): boolean {
  return (
    Number.isFinite(lon) &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function extractCoordinates(geometry: RawGeometry): [number, number] | null {
  const coords = geometry.coordinates;
  if (!Array.isArray(coords)) return null;

  if (geometry.type === 'Point' && coords.length >= 2) {
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (isValidCoord(lon, lat)) {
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
        if (isValidCoord(lon, lat)) {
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

  track.sort((a, b) => safeTimestamp(a.date) - safeTimestamp(b.date));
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

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

async function fetchFromNasaWithRetry(url: string): Promise<NaturalEvent[]> {
  let lastError: Error = new Error('Unable to reach NASA EONET right now.');

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'NaturalEventsExplorer/1.0',
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const err = new Error(`NASA EONET responded with status ${response.status}.`);
        if (attempt < MAX_ATTEMPTS && isRetryableStatus(response.status)) {
          lastError = err;
          await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 1200);
          continue;
        }
        throw err;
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

      normalized.sort((a, b) => safeTimestamp(b.latest.date) - safeTimestamp(a.latest.date));
      return normalized;
    } catch (error) {
      const message =
        error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
          ? 'NASA EONET request timed out.'
          : error instanceof Error
            ? error.message
            : 'Network error while reaching NASA EONET.';

      lastError = new Error(message);

      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 1200);
        continue;
      }
    }
  }

  throw lastError;
}

export async function fetchNaturalEvents(options: FetchEventsOptions = {}): Promise<EventsResult> {
  const status = options.status ?? 'open';
  const category = options.category && options.category !== 'all' ? options.category : 'all';
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 36), 1), 60);
  const cacheKey = `${status}:${category}:${limit}`;

  const existing = cache.get(cacheKey);
  const now = Date.now();
  const isFresh = existing && now - existing.fetchedAt < CACHE_TTL_MS;

  if (isFresh && !options.forceRefresh) {
    return {
      events: existing.events,
      fetchedAt: new Date(existing.fetchedAt).toISOString(),
      cached: true,
      stale: false,
    };
  }

  const activePromise = inFlight.get(cacheKey);
  if (activePromise) {
    return activePromise;
  }

  const url = new URL(EONET_EVENTS_URL);
  url.searchParams.set('limit', String(limit));
  if (status !== 'all') {
    url.searchParams.set('status', status);
  }
  if (category !== 'all') {
    url.searchParams.set('category', category);
  }

  const requestPromise = (async (): Promise<EventsResult> => {
    try {
      const events = await fetchFromNasaWithRetry(url.toString());
      const fetchedAt = Date.now();
      cache.set(cacheKey, { events, fetchedAt });
      return {
        events,
        fetchedAt: new Date(fetchedAt).toISOString(),
        cached: false,
        stale: false,
      };
    } catch (error) {
      // Serve the last known good snapshot instead of failing a visitor's screen
      if (existing) {
        return {
          events: existing.events,
          fetchedAt: new Date(existing.fetchedAt).toISOString(),
          cached: true,
          stale: true,
        };
      }
      throw error;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, requestPromise);
  return requestPromise;
}

export async function warmDefaultEvents(): Promise<void> {
  try {
    await fetchNaturalEvents({ status: 'open', category: 'all', limit: 36 });
  } catch (error) {
    console.warn('Initial NASA EONET pre-warm failed:', error instanceof Error ? error.message : error);
  }
}
