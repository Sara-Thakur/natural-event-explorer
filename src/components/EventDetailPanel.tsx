import { motion } from 'motion/react';
import { Bookmark, BookmarkCheck, ExternalLink, RotateCcw } from 'lucide-react';
import {
  formatCoords,
  formatEventDate,
  formatRelativeDays,
  getCategoryStyle,
} from '../lib/eventMeta.ts';
import type { NaturalEvent } from '../types/eonet.ts';

interface EventDetailPanelProps {
  event: NaturalEvent | null;
  isLoading: boolean;
  error: string | null;
  isWatchlisted: boolean;
  isMutatingWatchlist: boolean;
  onToggleWatchlist: () => void;
  onRetry: () => void;
}

function TrackSparkline({ event }: { event: NaturalEvent }) {
  const points = event.track;
  if (points.length < 2) return null;

  const hasMagnitude = points.every((pt) => typeof pt.magnitudeValue === 'number');
  const values = points.map((pt, idx) =>
    hasMagnitude ? (pt.magnitudeValue as number) : idx + 1
  );

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  const width = 320;
  const height = 76;
  const padX = 10;
  const padY = 12;

  const coords = points.map((_, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((values[i] - minVal) / range) * (height - padY * 2);
    return { x, y };
  });

  const pathD = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const style = getCategoryStyle(event.category.id);

  return (
    <div className="mt-5 border-t border-slate-100 pt-4">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
        <span>
          {hasMagnitude
            ? `Recorded intensity (${points[0].magnitudeUnit || 'units'})`
            : 'Observation timeline'}
        </span>
        <span className="font-mono tabular-nums">
          {points.length} checkpoints
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-20 w-full overflow-visible rounded-lg bg-slate-50 p-1"
        role="img"
        aria-label="Event observation timeline chart"
      >
        <motion.path
          key={event.id}
          d={pathD}
          fill="none"
          stroke={style.hex}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.3 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
        {coords.map((pt, idx) => (
          <circle
            key={points[idx].date + idx}
            cx={pt.x}
            cy={pt.y}
            r={idx === coords.length - 1 ? 4 : 2.5}
            fill={idx === coords.length - 1 ? style.hex : '#FFFFFF'}
            stroke={style.hex}
            strokeWidth={1.5}
          />
        ))}
      </svg>
    </div>
  );
}

export function EventDetailPanel({
  event,
  isLoading,
  error,
  isWatchlisted,
  isMutatingWatchlist,
  onToggleWatchlist,
  onRetry,
}: EventDetailPanelProps) {
  if (isLoading && !event) {
    return (
      <div className="flex h-full min-h-[340px] flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-4 w-28 rounded bg-slate-200" />
          <div className="h-7 w-3/4 rounded bg-slate-200" />
          <div className="h-4 w-1/2 rounded bg-slate-100" />
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
            <div className="h-12 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-start justify-center rounded-xl border border-red-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">Unable to load Earth events</h2>
        <p className="mt-1.5 text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
        >
          <RotateCcw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-start justify-center rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">No event selected</h2>
        <p className="mt-1 text-sm text-slate-500">
          Pick any event from the globe or the list below to see its coordinates and history.
        </p>
      </div>
    );
  }

  const style = getCategoryStyle(event.category.id);
  const Icon = style.Icon;
  const primarySource = event.sources[0];

  return (
    <motion.article
      key={event.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full min-h-[340px] flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Icon className={`h-4 w-4 ${style.textClass}`} />
            <span className={style.textClass}>{event.category.title}</span>
            <span aria-hidden="true">·</span>
            <span>{event.status === 'open' ? 'Active event' : 'Closed event'}</span>
          </div>

          <button
            type="button"
            disabled={isMutatingWatchlist}
            onClick={onToggleWatchlist}
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-colors disabled:opacity-60 ${
              isWatchlisted
                ? 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {isWatchlisted ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5 text-sky-600" />
                Saved
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                Save Event
              </>
            )}
          </button>
        </div>

        <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {event.title}
        </h1>

        {event.description && (
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{event.description}</p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Latest coordinates</p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
              {formatCoords(event.latest.latitude, event.latest.longitude)}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Last observed</p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
              {formatEventDate(event.latest.date)}
            </p>
            <p className="text-xs text-slate-500">{formatRelativeDays(event.latest.date)}</p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Peak measurement</p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
              {event.latest.magnitudeValue !== undefined
                ? `${event.latest.magnitudeValue} ${event.latest.magnitudeUnit || ''}`
                : 'Coordinate tracking'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Telemetry source</p>
            {primarySource ? (
              <a
                href={primarySource.url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-sky-700 hover:underline underline-offset-2"
              >
                {primarySource.id}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <p className="mt-1 text-sm text-slate-700">NASA EONET</p>
            )}
          </div>
        </div>

        <TrackSparkline event={event} />
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 font-mono text-xs text-slate-400">
        <span>Event ID: {event.id}</span>
        <span>{event.track.length} logged points</span>
      </div>
    </motion.article>
  );
}
