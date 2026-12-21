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
      <div className="divide-y divide-[#22303D] rounded-sm border border-[#243240] bg-[#0F1722]/82 backdrop-blur-xs">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex animate-pulse items-center justify-between gap-4 px-5 py-4">
            <div className="h-4 w-56 rounded-xs bg-[#1E2B38]" />
            <div className="h-4 w-24 rounded-xs bg-[#18232E]" />
            <div className="hidden h-4 w-32 rounded-xs bg-[#18232E] sm:block" />
            <div className="h-4 w-16 rounded-xs bg-[#1E2B38]" />
          </div>
        ))}
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-sm border border-[#243240] bg-[#0F1722]/82 p-5 backdrop-blur-xs"
          >
            <div className="h-3 w-28 rounded-xs bg-[#1E2B38]" />
            <div className="mt-3.5 h-5 w-4/5 rounded-xs bg-[#1E2B38]" />
            <div className="mt-6 flex justify-between border-t border-[#22303D] pt-3">
              <div className="h-3 w-28 rounded-xs bg-[#18232E]" />
              <div className="h-3 w-14 rounded-xs bg-[#18232E]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && events.length === 0) {
    return (
      <div className="rounded-sm border border-[#7F3D3C] bg-[#0F1722]/85 p-10 text-center backdrop-blur-xs">
        <p className="font-mono text-xs text-[#F2817F]">Connection error</p>
        <h3 className="mt-2 font-display text-xl font-semibold text-[#F1ECE1]">
          Could not fetch the NASA EONET feed
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#9BAAB8]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-sm bg-[#2D8BA4] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3CA1BD]"
        >
          <RotateCcw className="h-4 w-4" />
          Retry request
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-sm border border-[#243240] bg-[#0F1722]/82 p-10 text-center backdrop-blur-xs">
        <h3 className="font-display text-xl font-semibold text-[#F1ECE1]">
          No matching events found
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#9BAAB8]">
          Adjust your keyword search or return to all categories to browse the full feed.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-5 inline-flex h-10 items-center rounded-sm bg-[#F1ECE1] px-4 text-sm font-medium text-[#0B1219] transition-colors hover:bg-white"
        >
          Clear filters
        </button>
      </div>
    );
  }

  if (viewMode === 'list') {
    return (
      <div className="overflow-hidden rounded-sm border border-[#243240] bg-[#0F1722]/84 backdrop-blur-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-[#243240] bg-[#131E2A]/90 text-xs font-semibold text-[#A8B6C4]">
              <tr>
                <th className="px-5 py-3">Event</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3 text-right">Reading</th>
                <th className="px-4 py-3 text-right">Last updated</th>
                <th className="px-5 py-3 text-right">Pin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2B38]">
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
                      isSelected ? 'bg-[#163442]/75' : 'hover:bg-[#16222E]/70'
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-semibold text-[#F1ECE1]">{evt.title}</div>
                      <div className="font-mono text-[11px] tabular-nums text-[#8FA0AE]">
                        {evt.id}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-xs font-medium">
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${style.textClass}`} />
                        <span className={style.textClass}>{evt.category.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#C6D1DB]">
                      {formatCoords(evt.latest.latitude, evt.latest.longitude)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#F1ECE1]">
                      {evt.latest.magnitudeValue !== undefined
                        ? `${evt.latest.magnitudeValue} ${evt.latest.magnitudeUnit || ''}`
                        : `${evt.track.length} pts`}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-mono text-xs tabular-nums text-[#F1ECE1]">
                        {formatEventDate(evt.latest.date)}
                      </div>
                      <div className="text-[11px] text-[#8FA0AE]">
                        {formatRelativeDays(evt.latest.date)}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(evt);
                        }}
                        aria-label={
                          isSaved ? `Remove ${evt.title} from watchlist` : `Save ${evt.title}`
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#8FA0AE] transition-colors hover:bg-[#1E2E3D] hover:text-[#6CC4F2]"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="h-4 w-4 text-[#5BB5D0]" />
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
            tabIndex={0}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.18,
              delay: Math.min(index * 0.02, 0.2),
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={() => onSelectEvent(evt)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectEvent(evt);
              }
            }}
            className={`group flex cursor-pointer flex-col justify-between rounded-sm border p-5 backdrop-blur-xs transition-colors ${
              isSelected
                ? 'border-[#3D94AC] bg-[#142D3A]/85'
                : 'border-[#243240] bg-[#0F1722]/80 hover:border-[#496378] hover:bg-[#131F2D]/90'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-1.5 text-xs">
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${style.textClass}`} />
                  <span className={`truncate font-semibold ${style.textClass}`}>
                    {evt.category.title}
                  </span>
                  <span className="text-[#4F6173]" aria-hidden="true">·</span>
                  <span className="shrink-0 text-[#8FA0AE]">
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
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-[#8FA0AE] transition-colors hover:bg-[#1E2E3D] hover:text-[#6CC4F2]"
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-4 w-4 text-[#5BB5D0]" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              </div>

              <h3 className="mt-2.5 line-clamp-2 font-display text-lg font-medium leading-snug text-[#F1ECE1]">
                {evt.title}
              </h3>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#22303D] pt-3 text-xs">
              <span className="font-mono tabular-nums text-[#C6D1DB]">
                {formatCoords(evt.latest.latitude, evt.latest.longitude)}
              </span>

              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-[#9BAAB8] group-hover:text-[#6CC4F2]">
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
