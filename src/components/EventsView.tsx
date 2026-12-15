import { motion } from 'motion/react';
import { Bookmark, BookmarkCheck, RotateCcw } from 'lucide-react';
import {
  formatCoords,
  formatEventDate,
  formatRelativeDays,
  getCategoryStyle,
} from '../lib/eventMeta.ts';
import type { NaturalEvent } from '../types/eonet.ts';

export type ViewMode = 'grid' | 'list';

interface EventsViewProps {
  events: NaturalEvent[];
  selectedEventId: string | null;
  watchlistIds: Set<string>;
  viewMode: ViewMode;
  isLoading: boolean;
  error: string | null;
  onSelectEvent: (event: NaturalEvent) => void;
  onToggleWatchlist: (event: NaturalEvent) => void;
  onRetry: () => void;
  onClearFilters: () => void;
}

export function EventsView({
  events,
  selectedEventId,
  watchlistIds,
  viewMode,
  isLoading,
  error,
  onSelectEvent,
  onToggleWatchlist,
  onRetry,
  onClearFilters,
}: EventsViewProps) {
  if (isLoading && events.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="h-3.5 w-28 rounded bg-slate-200" />
            <div className="mt-3 h-5 w-4/5 rounded bg-slate-200" />
            <div className="mt-5 flex justify-between border-t border-slate-100 pt-3">
              <div className="h-3.5 w-24 rounded bg-slate-100" />
              <div className="h-3.5 w-16 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && events.length === 0) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
        <h3 className="text-base font-semibold text-slate-900">
          Failed to fetch NASA EONET feed
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
        >
          <RotateCcw className="h-4 w-4" />
          Retry Request
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h3 className="text-base font-semibold text-slate-900">No matching Earth events</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Try clearing your search filter or switching to another natural event category.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
        >
          Clear Filters
        </button>
      </div>
    );
  }

  if (viewMode === 'list') {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Coordinates</th>
                <th className="px-4 py-3.5 text-right">Measurement</th>
                <th className="px-4 py-3.5 text-right">Observed</th>
                <th className="px-5 py-3.5 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {events.map((evt) => {
                const style = getCategoryStyle(evt.category.id);
                const Icon = style.Icon;
                const isSelected = evt.id === selectedEventId;
                const isSaved = watchlistIds.has(evt.id);

                return (
                  <tr
                    key={evt.id}
                    onClick={() => onSelectEvent(evt)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-sky-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{evt.title}</div>
                      <div className="font-mono text-xs text-slate-400">{evt.id}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 shrink-0 ${style.textClass}`} />
                        <span className="text-slate-700">{evt.category.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                      {formatCoords(evt.latest.latitude, evt.latest.longitude)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700">
                      {evt.latest.magnitudeValue !== undefined
                        ? `${evt.latest.magnitudeValue} ${evt.latest.magnitudeUnit || ''}`
                        : `${evt.track.length} pts`}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="font-mono text-xs tabular-nums text-slate-800">
                        {formatEventDate(evt.latest.date)}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatRelativeDays(evt.latest.date)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(evt);
                        }}
                        aria-label={isSaved ? `Remove ${evt.title} from saved` : `Save ${evt.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="h-4 w-4 text-sky-600" />
                        ) : (
                          <Bookmark className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((evt, index) => {
        const style = getCategoryStyle(evt.category.id);
        const Icon = style.Icon;
        const isSelected = evt.id === selectedEventId;
        const isSaved = watchlistIds.has(evt.id);

        return (
          <motion.article
            key={evt.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.22,
              delay: Math.min(index * 0.025, 0.25),
              ease: [0.16, 1, 0.3, 1],
            }}
            whileHover={{ y: -2 }}
            onClick={() => onSelectEvent(evt)}
            className={`flex cursor-pointer flex-col justify-between rounded-xl border p-5 transition-colors ${
              isSelected
                ? 'border-sky-600 bg-sky-50/40'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
                  <Icon className={`h-4 w-4 shrink-0 ${style.textClass}`} />
                  <span className={`truncate ${style.textClass}`}>
                    {evt.category.title}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(evt);
                  }}
                  aria-label={isSaved ? `Remove ${evt.title} from saved` : `Save ${evt.title}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600"
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-4 w-4 text-sky-600" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              </div>

              <h3 className="mt-2.5 line-clamp-2 text-base font-semibold leading-snug text-slate-900">
                {evt.title}
              </h3>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                {formatCoords(evt.latest.latitude, evt.latest.longitude)}
              </span>
              <span className="shrink-0 font-mono tabular-nums text-slate-600">
                {evt.latest.magnitudeValue !== undefined
                  ? `${evt.latest.magnitudeValue} ${evt.latest.magnitudeUnit || ''}`
                  : formatRelativeDays(evt.latest.date)}
              </span>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
