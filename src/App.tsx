import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LayoutGrid, List, RefreshCw, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop.tsx';
import { EarthGlobe } from './components/EarthGlobe.tsx';
import { EventDetailPanel } from './components/EventDetailPanel.tsx';
import { EventsView, type ViewMode } from './components/EventsView.tsx';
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
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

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
      <div className="relative min-h-screen overflow-x-clip bg-[#090E14] text-[#F1ECE1]">
        <AmbientBackdrop />

        <div className="relative z-10 flex min-h-screen flex-col">
          <header className="border-b border-[#22303D] bg-[#0B121A]/80 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
              <a
                href="#atlas"
                className="whitespace-nowrap shrink-0 font-display text-xl font-semibold tracking-tight text-[#F1ECE1]"
              >
                Natural Events Explorer
              </a>

              <button
                type="button"
                onClick={() => void loadEvents(statusFilter, true)}
                disabled={isLoading}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm bg-[#2D8BA4] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3CA1BD] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh feed
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
            <section id="atlas" className="mb-8 border-b border-[#243240] pb-6">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F5F1E8] sm:text-[2.35rem]">
                    Earth Observatory Field Atlas
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-[#A3B1BF] sm:text-[15px]">
                    Tracking active storms, wildfires, volcanic activity, floods, and drifting icebergs directly from NASA EONET v3 satellite telemetry.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#C6D1DB]">
                  <span>{events.length} events</span>
                  <span className="text-[#4F6173]" aria-hidden="true">·</span>
                  <span>{categories.length} categories</span>
                  <span className="text-[#4F6173]" aria-hidden="true">·</span>
                  <span>{watchlist.length} pinned</span>
                  <span className="text-[#4F6173]" aria-hidden="true">·</span>
                  <span>Synced {syncedLabel}</span>
                </div>
              </div>
            </section>

            {actionError && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-sm border border-[#7F3D3C] bg-[#241315]/90 px-4 py-3 text-sm text-[#F5B4B2] backdrop-blur-xs">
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
              <div className="mb-6 flex items-center justify-between gap-3 rounded-sm border border-[#2F4355] bg-[#101C27]/90 px-4 py-3 text-sm text-[#C6D1DB] backdrop-blur-xs">
                <span>{watchlistNotice}</span>
                <button
                  type="button"
                  onClick={() => setWatchlistNotice(null)}
                  className="text-xs font-semibold text-[#F1ECE1] underline underline-offset-2"
                >
                  Dismiss
                </button>
              </div>
            )}

            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-7">
                <EarthGlobe
                  events={filteredEvents}
                  selectedEvent={selectedEvent}
                  onSelectEvent={setSelectedEvent}
                />
              </div>

              <div className="lg:col-span-5">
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
            </section>

            <section id="events-feed" className="mt-14 space-y-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F5F1E8]">
                    Recorded Events
                  </h2>
                  <p className="mt-1 text-sm text-[#9BAAB8]">
                    Showing {filteredEvents.length} of {events.length}{' '}
                    {statusFilter === 'open' ? 'active' : 'recently closed'} observations.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Event status"
                    className="inline-flex items-center rounded-sm border border-[#243240] bg-[#0F1722]/85 p-0.5 backdrop-blur-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('all');
                        setStatusFilter('open');
                      }}
                      className={`h-8 rounded-xs px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                        statusFilter === 'open'
                          ? 'bg-[#2D8BA4] text-white'
                          : 'text-[#9BAAB8] hover:text-[#F1ECE1]'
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
                      className={`h-8 rounded-xs px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                        statusFilter === 'closed'
                          ? 'bg-[#2D8BA4] text-white'
                          : 'text-[#9BAAB8] hover:text-[#F1ECE1]'
                      }`}
                    >
                      Closed
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-label="Display layout"
                    className="inline-flex items-center rounded-sm border border-[#243240] bg-[#0F1722]/85 p-0.5 backdrop-blur-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-xs px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                        viewMode === 'grid'
                          ? 'bg-[#F1ECE1] text-[#0B1219]'
                          : 'text-[#9BAAB8] hover:text-[#F1ECE1]'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-xs px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                        viewMode === 'list'
                          ? 'bg-[#F1ECE1] text-[#0B1219]'
                          : 'text-[#9BAAB8] hover:text-[#F1ECE1]'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      List
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 border-b border-[#243240] pb-0.5 lg:flex-row lg:items-end">
                <div
                  role="tablist"
                  aria-label="Filter by category"
                  className="flex items-center gap-5 overflow-x-auto pb-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === 'all'}
                    onClick={() => setCategoryFilter('all')}
                    className={`shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                      categoryFilter === 'all'
                        ? 'border-[#5BB5D0] text-[#F1ECE1]'
                        : 'border-transparent text-[#8FA0AE] hover:text-[#F1ECE1]'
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
                      className={`shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                        categoryFilter === cat.id
                          ? 'border-[#5BB5D0] text-[#F1ECE1]'
                          : 'border-transparent text-[#8FA0AE] hover:text-[#F1ECE1]'
                      }`}
                    >
                      {cat.title} <span className="ml-1 font-mono text-[11px] tabular-nums">{cat.count}</span>
                    </button>
                  ))}
                </div>

                <div className="relative mb-2 w-full lg:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA0AE]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search event title or type..."
                    aria-label="Filter natural events"
                    className="h-9 w-full rounded-sm border border-[#243240] bg-[#0F1722]/85 pl-9 pr-8 text-xs text-[#F1ECE1] placeholder:text-[#6E8090] backdrop-blur-xs transition-colors focus:border-[#5BB5D0] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-sm text-[#8FA0AE] hover:bg-[#1E2E3D] hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {error && events.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#7F3D3C] bg-[#241315]/90 px-4 py-3 text-sm text-[#F5B4B2] backdrop-blur-xs">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void loadEvents(statusFilter)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#7F3D3C] bg-[#140B0D] px-3 py-1.5 text-xs font-semibold text-[#F5B4B2] hover:bg-[#2E1719]"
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

            <section id="watchlist" className="mt-14 border-t border-[#243240] pt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F5F1E8]">
                    Saved Watchlist
                  </h2>
                  <p className="mt-1 text-sm text-[#9BAAB8]">
                    Events pinned for follow-up inspection ({watchlist.length} total).
                  </p>
                </div>
              </div>

              {watchlist.length === 0 ? (
                <p className="mt-5 rounded-sm border border-dashed border-[#2C3E4F] bg-[#0F1722]/75 px-5 py-6 text-sm text-[#9BAAB8] backdrop-blur-xs">
                  No pinned events yet. Select any event card or row and click the bookmark icon to keep it in this ledger.
                </p>
              ) : (
                <ul className="mt-5 divide-y divide-[#1E2B38] rounded-sm border border-[#243240] bg-[#0F1722]/82 backdrop-blur-xs">
                  {watchlist.map((item) => {
                    const style = getCategoryStyle(item.categoryId);
                    const Icon = style.Icon;

                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm transition-colors hover:bg-[#16222E]/75"
                      >
                        <button
                          type="button"
                          onClick={() => handleInspectWatchlistItem(item)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${style.textClass}`} />
                          <span className="truncate font-semibold text-[#F1ECE1] hover:text-[#6CC4F2]">
                            {item.title}
                          </span>
                          <span className="hidden shrink-0 text-xs text-[#8FA0AE] sm:inline">
                            {item.categoryTitle}
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-4">
                          <span className="hidden font-mono text-xs tabular-nums text-[#8FA0AE] md:inline">
                            {formatEventDate(item.date)}
                          </span>
                          <span className="hidden font-mono text-xs tabular-nums text-[#C6D1DB] sm:inline">
                            {formatCoords(item.latitude, item.longitude)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void removeWatchlistById(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#8FA0AE] transition-colors hover:bg-[#1E2E3D] hover:text-[#F2817F]"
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

          <footer id="source" className="mt-14 border-t border-[#22303D] bg-[#0B121A]/80 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#8FA0AE] sm:flex-row sm:items-center sm:px-6">
              <p>
                Natural Events Explorer · Data from{' '}
                <a
                  href="https://eonet.gsfc.nasa.gov/docs/v3"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#F1ECE1] underline underline-offset-2 hover:text-[#6CC4F2]"
                >
                  NASA EONET v3 Public API
                </a>
              </p>
              <p className="font-mono text-[11px]">MERN architecture · MongoDB / Local fallback</p>
            </div>
          </footer>
        </div>
      </div>
    </MotionConfig>
  );
}
