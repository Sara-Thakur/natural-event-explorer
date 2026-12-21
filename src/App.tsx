import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LayoutGrid, List, RefreshCw, RotateCcw, Search, Snowflake, Trash2, X } from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop.tsx';
import { EarthGlobe } from './components/EarthGlobe.tsx';
import { EventDetailPanel } from './components/EventDetailPanel.tsx';
import { EventsView, type ViewMode } from './components/EventsView.tsx';
import {
  ArcticSnowEdge,
  FooterSpruceAccent,
  HolidayGarlandLights,
} from './components/WinterDecor.tsx';
import { formatCoords, formatEventDate, getCategoryStyle } from './lib/eventMeta.ts';
import type { NaturalEvent, WatchlistItem } from './types/eonet.ts';

type EventStatusFilter = 'open' | 'closed';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const rawText = await response.text();
  let data: (T & { error?: string }) | null = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText) as T & { error?: string };
    } catch {
      if (!response.ok) {
        throw new Error(`Server returned an unexpected error (HTTP ${response.status}).`);
      }
      throw new Error('Received invalid JSON from server.');
    }
  }

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${response.status}).`);
  }

  return (data ?? {}) as T;
}

export default function App() {
  const [events, setEvents] = useState<NaturalEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<NaturalEvent | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [statusFilter, setStatusFilter] = useState<EventStatusFilter>('open');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [snowEnabled, setSnowEnabled] = useState(true);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMutatingWatchlist, setIsMutatingWatchlist] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [watchlistNotice, setWatchlistNotice] = useState<string | null>(null);

  const pendingSelectIdRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const loadEvents = useCallback(async (status: EventStatusFilter, forceRefresh = false) => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    const retryDelays = [1000, 2200];
    const query = `/api/events?status=${status}&limit=36${forceRefresh ? '&refresh=true' : ''}`;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        const data = await requestJson<{ events?: NaturalEvent[]; fetchedAt?: string }>(query);
        if (requestId !== requestIdRef.current) return;

        const nextEvents = Array.isArray(data.events) ? data.events : [];
        setEvents(nextEvents);
        setLastSyncedAt(data.fetchedAt ? new Date(data.fetchedAt) : new Date());

        const targetId = pendingSelectIdRef.current;
        pendingSelectIdRef.current = null;

        setSelectedEvent((prev) => {
          if (targetId) {
            const requested = nextEvents.find((e) => e.id === targetId);
            if (requested) return requested;
            setWatchlistNotice('That pinned event is not in the most recent 36 records for this view.');
          }
          return prev
            ? nextEvents.find((e) => e.id === prev.id) ?? nextEvents[0] ?? null
            : nextEvents[0] ?? null;
        });

        setIsLoading(false);
        return;
      } catch (err) {
        lastError = err;
        if (requestId !== requestIdRef.current) return;
        if (attempt < retryDelays.length) {
          await new Promise((resolve) => window.setTimeout(resolve, retryDelays[attempt]));
          if (requestId !== requestIdRef.current) return;
        }
      }
    }

    if (requestId === requestIdRef.current) {
      setError(lastError instanceof Error ? lastError.message : 'Unable to load Earth observatory feed.');
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(statusFilter);
  }, [loadEvents, statusFilter]);

  useEffect(() => {
    requestJson<{ items?: WatchlistItem[] }>('/api/watchlist')
      .then((data) => {
        if (Array.isArray(data.items)) setWatchlist(data.items);
      })
      .catch(() => {
        // Watchlist stays empty if unreachable; main feed surfaces errors
      });
  }, []);

  const categories = useMemo(() => {
    const counts = new Map<string, { id: string; title: string; count: number }>();
    for (const evt of events) {
      const existing = counts.get(evt.category.id);
      if (existing) existing.count += 1;
      else counts.set(evt.category.id, { id: evt.category.id, title: evt.category.title, count: 1 });
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [events]);

  const filteredEvents = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      if (categoryFilter !== 'all' && evt.category.id !== categoryFilter) return false;
      if (
        term &&
        !evt.title.toLowerCase().includes(term) &&
        !evt.category.title.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [events, categoryFilter, searchQuery]);

  const watchlistIds = useMemo(() => new Set(watchlist.map((item) => item.id)), [watchlist]);

  async function removeWatchlistById(id: string) {
    setActionError(null);
    setWatchlistNotice(null);
    try {
      const data = await requestJson<{ items?: WatchlistItem[] }>(
        `/api/watchlist/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      setWatchlist(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update watchlist.');
    }
  }

  async function toggleWatchlist(evt: NaturalEvent) {
    setIsMutatingWatchlist(true);
    setActionError(null);
    setWatchlistNotice(null);
    try {
      if (watchlistIds.has(evt.id)) {
        await removeWatchlistById(evt.id);
      } else {
        const body: WatchlistItem = {
          id: evt.id,
          title: evt.title,
          categoryId: evt.category.id,
          categoryTitle: evt.category.title,
          longitude: evt.latest.longitude,
          latitude: evt.latest.latitude,
          date: evt.latest.date,
        };
        const data = await requestJson<{ items?: WatchlistItem[] }>('/api/watchlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        setWatchlist(Array.isArray(data.items) ? data.items : []);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update watchlist.');
    } finally {
      setIsMutatingWatchlist(false);
    }
  }

  function handleInspectWatchlistItem(item: WatchlistItem) {
    setWatchlistNotice(null);
    const liveMatch = events.find((e) => e.id === item.id);
    if (liveMatch) {
      setSelectedEvent(liveMatch);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const alternateStatus: EventStatusFilter = statusFilter === 'open' ? 'closed' : 'open';
    pendingSelectIdRef.current = item.id;
    setCategoryFilter('all');
    setSearchQuery('');
    setStatusFilter(alternateStatus);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const syncedLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
    : '—';

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col overflow-x-clip bg-[#f6f1e7] text-[#15241f]">
        <header className="bg-[#0b1c17]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-5 py-3.5 sm:px-8">
            <a
              href="#atlas"
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 font-display text-lg font-bold tracking-tight text-[#f6f1e7]"
            >
              <Snowflake className="h-4 w-4 text-[#e6be6a]" aria-hidden="true" />
              Natural Events Explorer
            </a>

            <button
              type="button"
              onClick={() => void loadEvents(statusFilter, true)}
              disabled={isLoading}
              className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap bg-[#e6be6a] px-4 text-xs font-semibold text-[#0b1c17] transition-colors hover:bg-[#f3d99b] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh feed
            </button>
          </div>
          <HolidayGarlandLights />
        </header>

        <section
          id="atlas"
          className="relative grid w-full grid-cols-1 border-b border-[#c9c0b1]/70 lg:grid-cols-12"
        >
          <div className="relative flex flex-col overflow-hidden bg-[#0b1c17] lg:col-span-7 xl:col-span-8">
            <AmbientBackdrop snowEnabled={snowEnabled} />
            <div className="relative z-10 flex-1">
              <EarthGlobe
                events={filteredEvents}
                selectedEvent={selectedEvent}
                onSelectEvent={setSelectedEvent}
                snowEnabled={snowEnabled}
                onToggleSnow={() => setSnowEnabled((prev) => !prev)}
              />
            </div>
            <div className="relative z-10 bg-[#0b1c17]">
              <ArcticSnowEdge />
            </div>
          </div>

          <aside className="flex flex-col border-t border-[#c9c0b1]/70 bg-[#f6f1e7] lg:col-span-5 lg:border-l lg:border-t-0 xl:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#c9c0b1]/65 bg-[#ede5d6] px-6 py-2.5 font-mono text-[11px] tabular-nums text-[#485952] sm:px-8">
              <span>
                {events.length} events · {categories.length} types · {watchlist.length} pinned
              </span>
              <span>Synced {syncedLabel}</span>
            </div>

            <div className="flex-1">
              <EventDetailPanel
                event={selectedEvent}
                isLoading={isLoading}
                error={error}
                isWatchlisted={selectedEvent ? watchlistIds.has(selectedEvent.id) : false}
                isMutatingWatchlist={isMutatingWatchlist}
                onToggleWatchlist={() => {
                  if (selectedEvent) void toggleWatchlist(selectedEvent);
                }}
                onRetry={() => void loadEvents(statusFilter)}
              />
            </div>
          </aside>
        </section>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-10 sm:px-8 sm:py-12">
          {actionError && (
            <div className="mb-6 flex items-center justify-between gap-3 border border-[#9e2a2b]/40 bg-[#fbf8f2] px-4 py-3 text-sm text-[#9e2a2b]">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-xs font-semibold underline underline-offset-2"
              >
                Dismiss
              </button>
            </div>
          )}

          {watchlistNotice && (
            <div className="mb-6 flex items-center justify-between gap-3 border border-[#6fa8a2]/60 bg-[#ede5d6] px-4 py-3 text-sm text-[#15241f]">
              <span>{watchlistNotice}</span>
              <button
                type="button"
                onClick={() => setWatchlistNotice(null)}
                className="text-xs font-semibold text-[#9e2a2b] underline underline-offset-2"
              >
                Dismiss
              </button>
            </div>
          )}

          <section id="events-feed" className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#15241f] sm:text-[1.75rem]">
                  Recorded Events
                </h2>
                <p className="mt-1 text-sm text-[#485952]">
                  Showing {filteredEvents.length} of {events.length}{' '}
                  {statusFilter === 'open' ? 'active' : 'recently closed'} NASA EONET observations.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div
                  role="group"
                  aria-label="Event status"
                  className="inline-flex items-center border border-[#c9c0b1] bg-[#fbf8f2]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setStatusFilter('open');
                    }}
                    className={`h-9 px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      statusFilter === 'open'
                        ? 'bg-[#9e2a2b] text-[#fbf8f2]'
                        : 'text-[#485952] hover:text-[#15241f]'
                    }`}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setStatusFilter('closed');
                    }}
                    className={`h-9 px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      statusFilter === 'closed'
                        ? 'bg-[#9e2a2b] text-[#fbf8f2]'
                        : 'text-[#485952] hover:text-[#15241f]'
                    }`}
                  >
                    Closed
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Display layout"
                  className="inline-flex items-center border border-[#c9c0b1] bg-[#fbf8f2]"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                      viewMode === 'list'
                        ? 'bg-[#183d32] text-[#f6f1e7]'
                        : 'text-[#485952] hover:text-[#15241f]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    Index
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-[#183d32] text-[#f6f1e7]'
                        : 'text-[#485952] hover:text-[#15241f]'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Grid
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border-b border-[#15241f]/20 lg:flex-row lg:items-end">
              <div
                role="tablist"
                aria-label="Filter by category"
                className="flex items-center gap-6 overflow-x-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === 'all'}
                  onClick={() => setCategoryFilter('all')}
                  className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-xs font-semibold transition-colors ${
                    categoryFilter === 'all'
                      ? 'border-[#9e2a2b] text-[#15241f]'
                      : 'border-transparent text-[#6c665c] hover:text-[#15241f]'
                  }`}
                >
                  All <span className="ml-1 font-mono text-[11px] tabular-nums">{events.length}</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === cat.id}
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-xs font-semibold transition-colors ${
                      categoryFilter === cat.id
                        ? 'border-[#9e2a2b] text-[#15241f]'
                        : 'border-transparent text-[#6c665c] hover:text-[#15241f]'
                    }`}
                  >
                    {cat.title} <span className="ml-1 font-mono text-[11px] tabular-nums">{cat.count}</span>
                  </button>
                ))}
              </div>

              <div className="relative mb-2 w-full lg:w-72">
                <Search className="pointer-events-none absolute left-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6c665c]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title or category..."
                  aria-label="Filter natural events"
                  className="h-9 w-full border-b border-[#b3aa99] bg-transparent pl-6 pr-8 text-xs text-[#15241f] placeholder:text-[#867e71] transition-colors focus:border-[#9e2a2b] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-0 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-[#6c665c] hover:text-[#15241f]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {error && events.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#9e2a2b]/40 bg-[#fbf8f2] px-4 py-3 text-sm text-[#9e2a2b]">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadEvents(statusFilter)}
                  className="inline-flex items-center gap-1.5 border border-[#9e2a2b]/40 bg-[#f6f1e7] px-3 py-1.5 text-xs font-semibold text-[#9e2a2b] hover:bg-[#ede5d6]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            )}

            <EventsView
              events={filteredEvents}
              selectedEventId={selectedEvent?.id ?? null}
              watchlistIds={watchlistIds}
              viewMode={viewMode}
              isLoading={isLoading}
              error={error}
              onSelectEvent={(evt) => {
                setWatchlistNotice(null);
                setSelectedEvent(evt);
              }}
              onToggleWatchlist={(evt) => void toggleWatchlist(evt)}
              onRetry={() => void loadEvents(statusFilter)}
              onClearFilters={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
            />
          </section>

          <section id="watchlist" className="mt-14 border-t border-[#15241f]/20 pt-9">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#15241f]">
                  Saved Watchlist
                </h2>
                <p className="mt-1 text-sm text-[#485952]">
                  Events pinned for follow-up inspection ({watchlist.length} total).
                </p>
              </div>
            </div>

            {watchlist.length === 0 ? (
              <p className="mt-5 border-y border-[#c9c0b1]/60 py-6 text-sm text-[#485952]">
                No pinned events yet. Select any row or tile above and click the bookmark icon to save it here.
              </p>
            ) : (
              <ul className="mt-5 divide-y divide-[#c9c0b1]/55 border-y border-[#c9c0b1]/55">
                {watchlist.map((item) => {
                  const style = getCategoryStyle(item.categoryId);
                  const Icon = style.Icon;

                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-4 px-2 py-3.5 text-sm transition-colors hover:bg-[#fbf8f2]"
                    >
                      <button
                        type="button"
                        onClick={() => handleInspectWatchlistItem(item)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${style.textClass}`} />
                        <span className="truncate font-display text-[15px] font-semibold text-[#15241f] hover:text-[#9e2a2b]">
                          {item.title}
                        </span>
                        <span className="hidden shrink-0 text-xs text-[#6c665c] sm:inline">
                          {item.categoryTitle}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-5">
                        <span className="hidden font-mono text-xs tabular-nums text-[#6c665c] md:inline">
                          {formatEventDate(item.date)}
                        </span>
                        <span className="hidden font-mono text-xs tabular-nums text-[#485952] sm:inline">
                          {formatCoords(item.latitude, item.longitude)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeWatchlistById(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center text-[#6c665c] transition-colors hover:bg-[#ede5d6] hover:text-[#9e2a2b]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </main>

        <footer id="source" className="mt-10 border-t border-[#e6be6a]/20 bg-[#0b1c17]">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 px-5 py-5 text-xs text-[#b9e2df]/80 sm:flex-row sm:items-center sm:px-8">
            <div className="flex items-center gap-4">
              <FooterSpruceAccent />
              <p>
                Natural Events Explorer · Live records from{' '}
                <a
                  href="https://eonet.gsfc.nasa.gov/docs/v3"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#f6f1e7] underline decoration-[#e6be6a]/65 underline-offset-4 hover:text-[#e6be6a]"
                >
                  NASA EONET v3 Public API
                </a>
              </p>
            </div>
            <p className="font-mono text-[11px] text-[#e8e0cf]/70">
              Express · React · MongoDB / Local fallback
            </p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
