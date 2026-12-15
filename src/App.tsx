import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LayoutGrid, List, RefreshCw, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { EarthGlobe } from './components/EarthGlobe.tsx';
import { EventDetailPanel } from './components/EventDetailPanel.tsx';
import { EventsView, type ViewMode } from './components/EventsView.tsx';
import { formatCoords, getCategoryStyle } from './lib/eventMeta.ts';
import type { NaturalEvent, WatchlistItem } from './types/eonet.ts';

type EventStatusFilter = 'open' | 'closed';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

export default function App() {
  const [events, setEvents] = useState<NaturalEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<NaturalEvent | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);

  const [statusFilter, setStatusFilter] = useState<EventStatusFilter>('open');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMutatingWatchlist, setIsMutatingWatchlist] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadEvents = useCallback(async (status: EventStatusFilter) => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await requestJson<{ events: NaturalEvent[] }>(
        `/api/events?status=${status}&limit=36`
      );
      const nextEvents = data.events || [];
      setEvents(nextEvents);
      setSelectedEvent((prev) =>
        prev ? nextEvents.find((e) => e.id === prev.id) ?? nextEvents[0] ?? null : nextEvents[0] ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Earth observatory feed.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(statusFilter);
  }, [loadEvents, statusFilter]);

  useEffect(() => {
    requestJson<{ items: WatchlistItem[] }>('/api/watchlist')
      .then((data) => {
        if (Array.isArray(data.items)) setWatchlist(data.items);
      })
      .catch(() => {
        // Watchlist is optional; main feed surfaces connection errors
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
      if (term && !evt.title.toLowerCase().includes(term) && !evt.category.title.toLowerCase().includes(term)) {
        return false;
      }
      return true;
    });
  }, [events, categoryFilter, searchQuery]);

  const watchlistIds = useMemo(() => new Set(watchlist.map((item) => item.id)), [watchlist]);

  async function removeWatchlistById(id: string) {
    setActionError(null);
    try {
      const data = await requestJson<{ items: WatchlistItem[] }>(
        `/api/watchlist/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      setWatchlist(data.items || []);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update watchlist.');
    }
  }

  async function toggleWatchlist(evt: NaturalEvent) {
    setIsMutatingWatchlist(true);
    setActionError(null);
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
        const data = await requestJson<{ items: WatchlistItem[] }>('/api/watchlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        setWatchlist(data.items || []);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update watchlist.');
    } finally {
      setIsMutatingWatchlist(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
            <a
              href="#globe"
              className="whitespace-nowrap shrink-0 font-display text-lg font-bold tracking-tight text-slate-900"
            >
              Natural Events Explorer
            </a>

            <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
              <a
                href="#globe"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
              >
                Globe View
              </a>
              <a
                href="#events-feed"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
              >
                Live Events
              </a>
              <a
                href="#watchlist"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
              >
                Watchlist
              </a>
              <a
                href="#api-source"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
              >
                API Source
              </a>
            </nav>

            <button
              type="button"
              onClick={() => void loadEvents(statusFilter)}
              disabled={isLoading}
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-sky-600 px-4 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Sync NASA Feed
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
          {actionError && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-xs font-medium underline underline-offset-2"
              >
                Dismiss
              </button>
            </div>
          )}

          <section id="globe" className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-6">
              <EarthGlobe
                events={filteredEvents}
                selectedEvent={selectedEvent}
                onSelectEvent={setSelectedEvent}
              />
            </div>

            <div className="lg:col-span-6">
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

          <section id="events-feed" className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">
                  Global Natural Events
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Live satellite-tracked storms, wildfires, volcanoes, and ice activity from NASA EONET.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="group"
                  aria-label="Event status"
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setStatusFilter('open');
                    }}
                    className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                      statusFilter === 'open'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Active Events
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setStatusFilter('closed');
                    }}
                    className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                      statusFilter === 'closed'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Recently Closed
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Display layout"
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                      viewMode === 'list'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    List
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div className="relative w-full md:max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by event name or category..."
                  aria-label="Filter natural events"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                    categoryFilter === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  All ({events.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                      categoryFilter === cat.id
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat.title} ({cat.count})
                  </button>
                ))}
              </div>
            </div>

            {error && events.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadEvents(statusFilter)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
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
              onSelectEvent={setSelectedEvent}
              onToggleWatchlist={(evt) => void toggleWatchlist(evt)}
              onRetry={() => void loadEvents(statusFilter)}
              onClearFilters={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
            />
          </section>

          <section id="watchlist" className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Saved Watchlist</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Events pinned for ongoing monitoring ({watchlist.length} saved).
                </p>
              </div>
            </div>

            {watchlist.length === 0 ? (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500">
                No events saved yet. Click the bookmark icon on any event card or row to pin it here.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {watchlist.map((item) => {
                  const style = getCategoryStyle(item.categoryId);
                  const Icon = style.Icon;
                  const liveMatch = events.find((e) => e.id === item.id);

                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-4 py-3 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (liveMatch) {
                            setSelectedEvent(liveMatch);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left hover:text-sky-700"
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${style.textClass}`} />
                        <span className="truncate font-medium text-slate-900">
                          {item.title}
                        </span>
                        <span className="hidden shrink-0 text-xs text-slate-500 sm:inline">
                          {item.categoryTitle}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-4">
                        <span className="hidden font-mono text-xs tabular-nums text-slate-400 sm:inline">
                          {formatCoords(item.latitude, item.longitude)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeWatchlistById(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600"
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

        <footer id="api-source" className="mt-12 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
            <p>
              Natural Events Explorer · Powered by the{' '}
              <a
                href="https://eonet.gsfc.nasa.gov/docs/v3"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-slate-700 underline underline-offset-2 hover:text-sky-700"
              >
                NASA EONET v3 Public API
              </a>
            </p>
            <p>Express + React + Node.js + MongoDB / Local Store</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
