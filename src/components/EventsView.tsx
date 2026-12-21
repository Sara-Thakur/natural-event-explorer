import { motion } from 'motion/react';
import { ArrowUpRight, Bookmark, BookmarkCheck, RotateCcw } from 'lucide-react';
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
    return viewMode === 'list' ? (
      <div className="divide-y divide-[#c9c0b1]/55 border-b border-[#c9c0b1]/55">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex animate-pulse items-center justify-between gap-4 py-4">
            <div className="h-4 w-56 bg-[#e4dcca]" />
            <div className="h-4 w-24 bg-[#ece5d7]" />
            <div className="hidden h-4 w-32 bg-[#ece5d7] sm:block" />
            <div className="h-4 w-16 bg-[#e4dcca]" />
          </div>
        ))}
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-px border border-[#c9c0b1]/70 bg-[#c9c0b1]/70 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="animate-pulse bg-[#fbf8f2] p-6">
            <div className="h-3 w-28 bg-[#e4dcca]" />
            <div className="mt-4 h-5 w-4/5 bg-[#e4dcca]" />
            <div className="mt-8 flex justify-between pt-3">
              <div className="h-3 w-28 bg-[#ece5d7]" />
              <div className="h-3 w-14 bg-[#ece5d7]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && events.length === 0) {
    return (
      <div className="border border-[#9e2a2b]/35 bg-[#fbf8f2] p-10 text-center">
        <p className="font-mono text-xs font-medium text-[#9e2a2b]">Connection error</p>
        <h3 className="mt-2 font-display text-xl font-semibold text-[#15241f]">
          Could not fetch the NASA EONET feed
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#485952]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex h-10 items-center gap-2 bg-[#9e2a2b] px-4 text-xs font-semibold text-[#fbf8f2] transition-colors hover:bg-[#7c1f20]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Retry request
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="border-y border-[#c9c0b1]/65 py-12 text-center">
        <h3 className="font-display text-xl font-semibold text-[#15241f]">
          No matching events found
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#485952]">
          Adjust your keyword search or return to all categories to browse the full feed.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-5 inline-flex h-10 items-center bg-[#9e2a2b] px-4 text-xs font-semibold text-[#fbf8f2] transition-colors hover:bg-[#7c1f20]"
        >
          Clear filters
        </button>
      </div>
    );
  }

  if (viewMode === 'list') {
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-[#15241f]/20 text-[11px] font-semibold text-[#595348]">
            <tr>
              <th className="py-3 pr-4">Event</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Position</th>
              <th className="px-4 py-3 text-right">Reading</th>
              <th className="px-4 py-3 text-right">Last updated</th>
              <th className="py-3 pl-4 text-right">Watchlist</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#c9c0b1]/55 border-b border-[#c9c0b1]/55">
            {events.map((evt) => {
              const style = getCategoryStyle(evt.category.id);
              const Icon = style.Icon;
              const isSelected = evt.id === selectedEventId;
              const isSaved = watchlistIds.has(evt.id);

              return (
                <tr
                  key={evt.id}
                  tabIndex={0}
                  onClick={() => onSelectEvent(evt)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectEvent(evt);
                    }
                  }}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#e8decc]' : 'hover:bg-[#fbf8f2]'
                  }`}
                >
                  <td className="py-3.5 pl-2 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full transition-opacity ${
                          isSelected ? 'bg-[#9e2a2b] opacity-100' : 'bg-[#9e2a2b] opacity-0'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="font-display text-[15px] font-semibold text-[#15241f]">
                          {evt.title}
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-[#6c665c]">
                          {evt.id}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium">
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${style.textClass}`} />
                      <span className={style.textClass}>{evt.category.title}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#485952]">
                    {formatCoords(evt.latest.latitude, evt.latest.longitude)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-[#15241f]">
                    {evt.latest.magnitudeValue !== undefined
                      ? `${evt.latest.magnitudeValue} ${evt.latest.magnitudeUnit || ''}`
                      : `${evt.track.length} pts`}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="font-mono text-xs tabular-nums text-[#15241f]">
                      {formatEventDate(evt.latest.date)}
                    </div>
                    <div className="text-[11px] text-[#6c665c]">
                      {formatRelativeDays(evt.latest.date)}
                    </div>
                  </td>
                  <td className="py-3.5 pl-4 pr-2 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(evt);
                      }}
                      aria-label={
                        isSaved ? `Remove ${evt.title} from watchlist` : `Save ${evt.title}`
                      }
                      className="inline-flex h-8 w-8 items-center justify-center text-[#6c665c] transition-colors hover:bg-[#e8decc] hover:text-[#15241f]"
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4 text-[#9e2a2b]" />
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
    );
  }

  return (
    <div className="grid grid-cols-1 gap-px border border-[#c9c0b1]/70 bg-[#c9c0b1]/70 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((evt, index) => {
        const style = getCategoryStyle(evt.category.id);
        const Icon = style.Icon;
        const isSelected = evt.id === selectedEventId;
        const isSaved = watchlistIds.has(evt.id);

        return (
          <motion.article
            key={evt.id}
            tabIndex={0}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: 0.16,
              delay: Math.min(index * 0.015, 0.15),
            }}
            onClick={() => onSelectEvent(evt)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectEvent(evt);
              }
            }}
            className={`group flex cursor-pointer flex-col justify-between p-5 transition-colors ${
              isSelected
                ? 'bg-[#e8decc]'
                : 'bg-[#fbf8f2] hover:bg-[#f2ece0]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-1.5 text-xs">
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${style.textClass}`} />
                  <span className={`truncate font-semibold ${style.textClass}`}>
                    {evt.category.title}
                  </span>
                  <span className="text-[#b3aa99]" aria-hidden="true">·</span>
                  <span className="shrink-0 text-[#6c665c]">
                    {formatRelativeDays(evt.latest.date)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(evt);
                  }}
                  aria-label={
                    isSaved ? `Remove ${evt.title} from watchlist` : `Save ${evt.title}`
                  }
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#6c665c] transition-colors hover:bg-[#e8decc] hover:text-[#15241f]"
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-4 w-4 text-[#9e2a2b]" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              </div>

              <h3 className="mt-3 line-clamp-2 font-display text-[17px] font-semibold leading-snug text-[#15241f]">
                {evt.title}
              </h3>
            </div>

            <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#c9c0b1]/55 pt-3 text-xs">
              <span className="font-mono tabular-nums text-[#485952]">
                {formatCoords(evt.latest.latitude, evt.latest.longitude)}
              </span>

              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-[#595348] group-hover:text-[#9e2a2b]">
                {evt.latest.magnitudeValue !== undefined
                  ? `${evt.latest.magnitudeValue} ${evt.latest.magnitudeUnit || ''}`
                  : `${evt.track.length} pts`}
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" />
              </span>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
