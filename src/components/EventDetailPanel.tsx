import { motion } from 'motion/react';
import { Bookmark, BookmarkCheck, ExternalLink, RotateCcw } from 'lucide-react';
import {
  formatCoords,
  formatEventDate,
  formatEventTime,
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

  const width = 340;
  const height = 88;
  const padX = 12;
  const padTop = 12;
  const padBottom = 14;

  const coords = points.map((_, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padBottom - ((values[i] - minVal) / range) * (height - padTop - padBottom);
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padBottom).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padBottom).toFixed(1)} Z`;

  const style = getCategoryStyle(event.category.id);
  const gradId = `spark-fill-${event.id.replace(/[^a-zA-Z0-9]/g, '')}`;
  const unitLabel = hasMagnitude ? points[0].magnitudeUnit || '' : 'pt';

  return (
    <div className="mt-5 border-t border-[#22303D] pt-4">
      <div className="mb-2 flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-[#C6D1DB]">
          {hasMagnitude
            ? `Intensity profile (${unitLabel || 'recorded value'})`
            : 'Tracked observation sequence'}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[#8FA0AE]">
          {hasMagnitude ? `${minVal}–${maxVal} ${unitLabel}` : `${points.length} fixes`}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-24 w-full overflow-visible rounded-sm border border-[#22303D] bg-[#0A1118]/90"
        role="img"
        aria-label="Event observation timeline chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={style.hex} stopOpacity="0.32" />
            <stop offset="100%" stopColor={style.hex} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[padTop, (padTop + height - padBottom) / 2, height - padBottom].map((yLine, idx) => (
          <line
            key={idx}
            x1={padX}
            y1={yLine}
            x2={width - padX}
            y2={yLine}
            stroke="#243240"
            strokeWidth={0.75}
            strokeDasharray={idx === 2 ? undefined : '2 3'}
          />
        ))}

        <motion.path
          key={`${event.id}-area`}
          d={areaPath}
          fill={`url(#${gradId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
        />

        <motion.path
          key={event.id}
          d={linePath}
          fill="none"
          stroke={style.hex}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        />

        {coords.map((pt, idx) => (
          <circle
            key={`${points[idx].date}-${idx}`}
            cx={pt.x}
            cy={pt.y}
            r={idx === coords.length - 1 ? 3.8 : 2.1}
            fill={idx === coords.length - 1 ? style.hex : '#0A1118'}
            stroke={style.hex}
            strokeWidth={1.4}
          />
        ))}
      </svg>

      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8FA0AE]">
        <span>{formatEventDate(points[0].date)}</span>
        <span>{formatEventDate(points[points.length - 1].date)}</span>
      </div>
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
      <div className="flex h-full min-h-[420px] flex-col justify-between rounded-sm border border-[#243240] bg-[#0F1722]/82 p-6 backdrop-blur-xs">
        <div className="animate-pulse space-y-5">
          <div className="h-3.5 w-32 rounded-xs bg-[#1E2B38]" />
          <div className="h-8 w-4/5 rounded-xs bg-[#1E2B38]" />
          <div className="space-y-3 border-t border-[#22303D] pt-5">
            <div className="h-5 w-full rounded-xs bg-[#18232E]" />
            <div className="h-5 w-full rounded-xs bg-[#18232E]" />
            <div className="h-5 w-3/4 rounded-xs bg-[#18232E]" />
          </div>
          <div className="h-24 w-full rounded-xs bg-[#18232E]" />
        </div>
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-start justify-center rounded-sm border border-[#7F3D3C] bg-[#0F1722]/85 p-6 backdrop-blur-xs">
        <p className="font-mono text-xs text-[#F2817F]">Feed unreachable</p>
        <h2 className="mt-2 text-2xl font-semibold text-[#F1ECE1]">Unable to load event dossier</h2>
        <p className="mt-2 text-sm text-[#9BAAB8]">{error}</p>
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

  if (!event) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-start justify-center rounded-sm border border-[#243240] bg-[#0F1722]/82 p-6 backdrop-blur-xs">
        <h2 className="text-xl font-semibold text-[#F1ECE1]">Select an event to inspect</h2>
        <p className="mt-2 max-w-sm text-sm text-[#9BAAB8]">
          Click any marker on the globe or choose an entry from the feed below to view its full coordinates and track history.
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
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full min-h-[420px] flex-col justify-between rounded-sm border border-[#243240] bg-[#0F1722]/82 p-6 backdrop-blur-xs"
    >
      <div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BAAB8]">
          <Icon className={`h-3.5 w-3.5 ${style.textClass}`} />
          <span className={`font-semibold ${style.textClass}`}>{event.category.title}</span>
          <span aria-hidden="true">·</span>
          <span>{event.status === 'open' ? 'Active' : 'Closed'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums">{event.id}</span>
        </div>

        <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-[#F1ECE1] sm:text-[1.75rem]">
          {event.title}
        </h2>

        {event.description && (
          <p className="mt-2.5 text-sm leading-relaxed text-[#BAC5CF]">{event.description}</p>
        )}

        <dl className="mt-5 divide-y divide-[#22303D] border-y border-[#22303D] text-sm">
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-xs font-medium text-[#8FA0AE]">Latest position</dt>
            <dd className="font-mono text-xs font-medium tabular-nums text-[#F1ECE1]">
              {formatCoords(event.latest.latitude, event.latest.longitude)}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-xs font-medium text-[#8FA0AE]">Last observed</dt>
            <dd className="text-right font-mono text-xs tabular-nums text-[#F1ECE1]">
              {formatEventDate(event.latest.date)}
              <span className="ml-2 text-[#8FA0AE]">{formatEventTime(event.latest.date)}</span>
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-xs font-medium text-[#8FA0AE]">Recency</dt>
            <dd className="text-xs font-medium text-[#F1ECE1]">
              {formatRelativeDays(event.latest.date)}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-xs font-medium text-[#8FA0AE]">Intensity reading</dt>
            <dd className="font-mono text-xs font-medium tabular-nums text-[#F1ECE1]">
              {event.latest.magnitudeValue !== undefined
                ? `${event.latest.magnitudeValue} ${event.latest.magnitudeUnit || ''}`
                : 'Coordinate fix only'}
            </dd>
          </div>
        </dl>

        <TrackSparkline event={event} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          disabled={isMutatingWatchlist}
          onClick={onToggleWatchlist}
          className={`inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-sm px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${
            isWatchlisted
              ? 'border border-[#3D94AC] bg-[#163442] text-[#B7E3EE] hover:bg-[#1C4354]'
              : 'bg-[#2D8BA4] text-white hover:bg-[#3CA1BD]'
          }`}
        >
          {isWatchlisted ? (
            <>
              <BookmarkCheck className="h-3.5 w-3.5" />
              Saved in watchlist
            </>
          ) : (
            <>
              <Bookmark className="h-3.5 w-3.5" />
              Pin to watchlist
            </>
          )}
        </button>

        {primarySource ? (
          <a
            href={primarySource.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-sm border border-[#2A3A4A] bg-[#131E2A] px-3.5 text-xs font-medium text-[#F1ECE1] transition-colors hover:border-[#5BB5D0]"
          >
            Source: {primarySource.id}
            <ExternalLink className="h-3.5 w-3.5 text-[#8FA0AE]" />
          </a>
        ) : (
          <span className="text-xs text-[#8FA0AE]">Source: NASA EONET</span>
        )}
      </div>
    </motion.article>
  );
}
