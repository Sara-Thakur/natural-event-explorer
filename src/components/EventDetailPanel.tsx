import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'motion/react';
import { Bookmark, BookmarkCheck, ExternalLink, RotateCcw } from 'lucide-react';
import { CornerFrostFern } from './WinterDecor.tsx';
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
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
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
  const height = 96;
  const padX = 14;
  const padTop = 14;
  const padBottom = 16;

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

  function handlePointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i += 1) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    setHoveredIdx(bestIdx);
  }

  const activeIdx = hoveredIdx !== null && hoveredIdx < points.length ? hoveredIdx : null;
  const activePoint = activeIdx !== null ? points[activeIdx] : null;
  const activeCoord = activeIdx !== null ? coords[activeIdx] : null;
  const activeValue = activeIdx !== null ? values[activeIdx] : null;

  return (
    <div className="mt-6 border-t border-[#c9c0b1]/65 pt-5">
      <div className="mb-2.5 flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-[#15241f]">
          {hasMagnitude
            ? `Intensity (${unitLabel || 'value'})`
            : 'Observation track'}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[#595348]">
          {activePoint && activeValue !== null
            ? hasMagnitude
              ? `${activeValue} ${unitLabel}`
              : `Fix ${activeIdx! + 1}/${points.length}`
            : hasMagnitude
              ? `${minVal}–${maxVal} ${unitLabel} · Hover`
              : `${points.length} fixes · Hover`}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-24 w-full cursor-crosshair overflow-visible border border-[#c9c0b1]/70 bg-[#fbf8f2]"
          role="img"
          aria-label="Interactive event observation timeline chart"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={style.inkHex} stopOpacity="0.22" />
              <stop offset="100%" stopColor={style.inkHex} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[padTop, (padTop + height - padBottom) / 2, height - padBottom].map((yLine, idx) => (
            <line
              key={idx}
              x1={padX}
              y1={yLine}
              x2={width - padX}
              y2={yLine}
              stroke="#9c9384"
              strokeWidth={0.75}
              strokeOpacity={idx === 2 ? 0.55 : 0.3}
              strokeDasharray={idx === 2 ? undefined : '2 3'}
            />
          ))}

          <motion.path
            key={`${event.id}-area`}
            d={areaPath}
            fill={`url(#${gradId})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          />

          <motion.path
            key={event.id}
            d={linePath}
            fill="none"
            stroke={style.inkHex}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.5 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          />

          {activeCoord && (
            <line
              x1={activeCoord.x}
              y1={padTop - 4}
              x2={activeCoord.x}
              y2={height - padBottom}
              stroke="#9e2a2b"
              strokeWidth={1}
              strokeDasharray="2 2"
            />
          )}

          {coords.map((pt, idx) => {
            const isHovered = activeIdx === idx;
            const isLast = idx === coords.length - 1;
            return (
              <g key={`${points[idx].date}-${idx}`}>
                {isHovered && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={7}
                    fill="none"
                    stroke="#9e2a2b"
                    strokeWidth={1.2}
                    strokeOpacity={0.5}
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 4.2 : isLast ? 3.6 : 2.2}
                  fill={isHovered || isLast ? style.inkHex : '#fbf8f2'}
                  stroke={isHovered ? '#0b1c17' : style.inkHex}
                  strokeWidth={isHovered ? 1.5 : 1.35}
                />
              </g>
            );
          })}
        </svg>

        {activePoint && activeCoord && activeValue !== null && (
          <div
            className="pointer-events-none absolute -top-2 z-20 -translate-y-full border border-[#e6be6a]/45 bg-[#0b1c17] px-2.5 py-1.5 text-[11px] text-[#f6f1e7] shadow-md"
            style={{
              left: `${Math.min(Math.max((activeCoord.x / width) * 100, 18), 82)}%`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <p className="whitespace-nowrap font-mono font-semibold tabular-nums">
              {hasMagnitude
                ? `${activeValue} ${unitLabel}`
                : `Point ${activeIdx! + 1} of ${points.length}`}
            </p>
            <p className="whitespace-nowrap font-mono text-[10px] tabular-nums text-[#e6be6a]">
              {formatEventDate(activePoint.date)} · {formatEventTime(activePoint.date)}
            </p>
            <p className="whitespace-nowrap font-mono text-[10px] tabular-nums text-[#b9e2df]">
              {formatCoords(activePoint.latitude, activePoint.longitude)}
            </p>
          </div>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#6c665c]">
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
      <div className="flex h-full flex-col justify-between p-6 sm:p-8">
        <div className="animate-pulse space-y-5">
          <div className="h-3.5 w-32 bg-[#e4dcca]" />
          <div className="h-8 w-4/5 bg-[#e4dcca]" />
          <div className="grid grid-cols-2 gap-4 border-t border-[#c9c0b1]/60 pt-5">
            <div className="h-10 bg-[#ece5d7]" />
            <div className="h-10 bg-[#ece5d7]" />
            <div className="h-10 bg-[#ece5d7]" />
            <div className="h-10 bg-[#ece5d7]" />
          </div>
          <div className="h-24 w-full bg-[#ece5d7]" />
        </div>
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="flex h-full flex-col items-start justify-center p-6 sm:p-8">
        <p className="font-mono text-xs font-medium text-[#9e2a2b]">Feed unreachable</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-[#15241f]">
          Unable to load event report
        </h2>
        <p className="mt-2 text-sm text-[#485952]">{error}</p>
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

  if (!event) {
    return (
      <div className="flex h-full flex-col items-start justify-center p-6 sm:p-8">
        <h2 className="font-display text-xl font-semibold text-[#15241f]">
          Select an event to inspect
        </h2>
        <p className="mt-2 max-w-sm text-sm text-[#485952]">
          Click any marker on the globe or choose an entry from the index below to view its coordinates and observation history.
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
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex h-full flex-col justify-between overflow-hidden p-6 sm:p-8"
    >
      <CornerFrostFern />
      <div className="relative z-10">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6c665c]">
          <Icon className={`h-3.5 w-3.5 ${style.textClass}`} />
          <span className={`font-semibold ${style.textClass}`}>{event.category.title}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[#15241f]">
            {event.status === 'open' ? 'Active' : 'Closed'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums">{event.id}</span>
        </div>

        <h2 className="mt-3 font-display text-2xl font-bold leading-[1.16] tracking-tight text-[#15241f] sm:text-[1.7rem]">
          {event.title}
        </h2>

        {event.description && (
          <p className="mt-2.5 text-sm leading-relaxed text-[#485952]">{event.description}</p>
        )}

        <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-[#c9c0b1]/65 pt-5">
          <div>
            <dt className="text-[11px] font-medium text-[#6c665c]">Latest position</dt>
            <dd className="mt-0.5 font-mono text-xs font-medium tabular-nums text-[#15241f]">
              {formatCoords(event.latest.latitude, event.latest.longitude)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-medium text-[#6c665c]">Intensity reading</dt>
            <dd className="mt-0.5 font-mono text-xs font-medium tabular-nums text-[#15241f]">
              {event.latest.magnitudeValue !== undefined
                ? `${event.latest.magnitudeValue} ${event.latest.magnitudeUnit || ''}`
                : 'Coordinate fix only'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-medium text-[#6c665c]">Last observed</dt>
            <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#15241f]">
              {formatEventDate(event.latest.date)}
              <span className="block text-[11px] text-[#6c665c]">
                {formatEventTime(event.latest.date)}
              </span>
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-medium text-[#6c665c]">Recency</dt>
            <dd className="mt-0.5 text-xs font-semibold text-[#1f5e5b]">
              {formatRelativeDays(event.latest.date)}
            </dd>
          </div>
        </dl>

        <TrackSparkline event={event} />
      </div>

      <div className="relative z-10 mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#c9c0b1]/65 pt-5">
        <button
          type="button"
          disabled={isMutatingWatchlist}
          onClick={onToggleWatchlist}
          className={`inline-flex h-10 items-center gap-2 whitespace-nowrap px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${
            isWatchlisted
              ? 'border border-[#9e2a2b] bg-transparent text-[#9e2a2b] hover:bg-[#ede5d6]'
              : 'bg-[#9e2a2b] text-[#fbf8f2] hover:bg-[#7c1f20]'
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
            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#183d32] underline decoration-[#6fa8a2] underline-offset-4 transition-colors hover:text-[#9e2a2b]"
          >
            Source report ({primarySource.id})
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-xs text-[#6c665c]">Source: NASA EONET</span>
        )}
      </div>
    </motion.article>
  );
}
