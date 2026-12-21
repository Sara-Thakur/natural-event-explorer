import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Minus, Pause, Plus, Play, Snowflake } from 'lucide-react';
import { formatCoords, getCategoryStyle } from '../lib/eventMeta.ts';
import { WORLD_CONTINENTS } from '../lib/worldLand.ts';
import type { NaturalEvent } from '../types/eonet.ts';

interface EarthGlobeProps {
  events: NaturalEvent[];
  selectedEvent: NaturalEvent | null;
  onSelectEvent: (event: NaturalEvent) => void;
  snowEnabled?: boolean;
  onToggleSnow?: () => void;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
}

interface MarkerPosition {
  event: NaturalEvent;
  x: number;
  y: number;
}

const DEG_TO_RAD = Math.PI / 180;

function projectPoint(
  lon: number,
  lat: number,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  radius: number
): ProjectedPoint {
  const lambda = lon * DEG_TO_RAD;
  const phi = lat * DEG_TO_RAD;

  const cosPhi = Math.cos(phi);
  const x0 = cosPhi * Math.sin(lambda);
  const y0 = Math.sin(phi);
  const z0 = cosPhi * Math.cos(lambda);

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const x1 = x0 * cosYaw - z0 * sinYaw;
  const z1 = x0 * sinYaw + z0 * cosYaw;

  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const y2 = y0 * cosPitch - z1 * sinPitch;
  const z2 = y0 * sinPitch + z1 * cosPitch;

  return {
    x: cx + x1 * radius,
    y: cy - y2 * radius,
    z: z2,
  };
}

export function EarthGlobe({
  events,
  selectedEvent,
  onSelectEvent,
  snowEnabled = true,
  onToggleSnow,
}: EarthGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isSpinning, setIsSpinning] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [hovered, setHovered] = useState<{ event: NaturalEvent; x: number; y: number; w: number } | null>(null);

  const rotRef = useRef({
    yaw: 0.4,
    pitch: 0.28,
    targetYaw: null as number | null,
    targetPitch: null as number | null,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    lastX: 0,
    lastY: 0,
    movedDistance: 0,
  });

  const screenMarkersRef = useRef<MarkerPosition[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const spinningRef = useRef(isSpinning);

  useEffect(() => {
    hoveredIdRef.current = hovered?.event.id ?? null;
  }, [hovered]);

  useEffect(() => {
    spinningRef.current = isSpinning;
  }, [isSpinning]);

  useEffect(() => {
    rotRef.current.targetZoom = zoomLevel;
  }, [zoomLevel]);

  // Turn the globe so the selected event faces directly toward the viewer (+yaw brings +lon forward)
  useEffect(() => {
    if (!selectedEvent) return;
    const { longitude, latitude } = selectedEvent.latest;
    rotRef.current.targetYaw = longitude * DEG_TO_RAD;
    rotRef.current.targetPitch = Math.max(-0.85, Math.min(0.85, latitude * DEG_TO_RAD));
  }, [selectedEvent?.id]);

  const legendCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const evt of events) {
      if (!seen.has(evt.category.id)) {
        seen.set(evt.category.id, evt.category.title);
      }
    }
    return Array.from(seen.entries()).slice(0, 5);
  }, [events]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function drawFrame(nowMs: number) {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(260, Math.floor(rect.width));
      const height = Math.max(260, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const rot = rotRef.current;
      rot.zoom += (rot.targetZoom - rot.zoom) * 0.12;

      if (rot.targetYaw !== null && rot.targetPitch !== null) {
        const diffYaw = Math.atan2(
          Math.sin(rot.targetYaw - rot.yaw),
          Math.cos(rot.targetYaw - rot.yaw)
        );
        const diffPitch = rot.targetPitch - rot.pitch;
        rot.yaw += diffYaw * 0.085;
        rot.pitch += diffPitch * 0.085;
        if (Math.abs(diffYaw) < 0.005 && Math.abs(diffPitch) < 0.005) {
          rot.targetYaw = null;
          rot.targetPitch = null;
        }
      } else if (spinningRef.current && !rot.dragging && !reducedMotion) {
        // Gentle eastward rotation of the front surface
        rot.yaw += 0.0018;
      }

      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.41;
      const radius = baseRadius * rot.zoom;

      // Glacier-mint & snow-ivory atmospheric limb halo
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.85, cx, cy, radius * 1.26);
      halo.addColorStop(0, 'rgba(246, 241, 231, 0.22)');
      halo.addColorStop(0.3, 'rgba(185, 226, 223, 0.22)');
      halo.addColorStop(0.68, 'rgba(111, 168, 162, 0.1)');
      halo.addColorStop(1, 'rgba(111, 168, 162, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.26, 0, Math.PI * 2);
      ctx.fill();

      // Outer cartographic degree tick ring (warm gold major ticks + frost minor ticks)
      const ringRadius = radius + 11;
      ctx.save();
      ctx.strokeStyle = 'rgba(246, 241, 231, 0.18)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      for (let deg = 0; deg < 360; deg += 10) {
        const rad = deg * DEG_TO_RAD;
        const isMajor = deg % 30 === 0;
        const inner = ringRadius - (isMajor ? 5 : 2.5);
        const outer = ringRadius + (isMajor ? 4 : 0);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
        ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
        ctx.strokeStyle = isMajor ? 'rgba(230, 190, 106, 0.62)' : 'rgba(185, 226, 223, 0.28)';
        ctx.stroke();
      }
      ctx.restore();

      // Deep Nordic evergreen-teal ocean sphere gradient
      const oceanGrad = ctx.createRadialGradient(
        cx - radius * 0.34,
        cy - radius * 0.32,
        radius * 0.06,
        cx,
        cy,
        radius
      );
      oceanGrad.addColorStop(0, '#2a625c');
      oceanGrad.addColorStop(0.52, '#143832');
      oceanGrad.addColorStop(1, '#0b1c17');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = oceanGrad;
      ctx.fill();
      ctx.clip();

      // Latitude graticule & champagne-gold equator
      for (let lat = -60; lat <= 60; lat += 30) {
        const isEquator = lat === 0;
        ctx.beginPath();
        ctx.strokeStyle = isEquator
          ? 'rgba(230, 190, 106, 0.62)'
          : 'rgba(246, 241, 231, 0.14)';
        ctx.lineWidth = isEquator ? 1 : 0.7;
        ctx.setLineDash(isEquator ? [3, 3] : []);
        let started = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = projectPoint(lon, lat, rot.yaw, rot.pitch, cx, cy, radius);
          if (p.z >= 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Longitude graticule
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(246, 241, 231, 0.12)';
        ctx.lineWidth = 0.7;
        let started = false;
        for (let lat = -84; lat <= 84; lat += 6) {
          const p = projectPoint(lon, lat, rot.yaw, rot.pitch, cx, cy, radius);
          if (p.z >= 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Frosted parchment-sage continents with snow-ivory coastline
      ctx.fillStyle = '#536d65';
      ctx.strokeStyle = 'rgba(246, 241, 231, 0.74)';
      ctx.lineWidth = 0.85;
      ctx.lineJoin = 'round';

      for (const polygon of WORLD_CONTINENTS) {
        ctx.beginPath();
        let anyFront = false;
        let started = false;
        for (const [lon, lat] of polygon) {
          const p = projectPoint(lon, lat, rot.yaw, rot.pitch, cx, cy, radius);
          if (p.z > -0.15) anyFront = true;
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        if (anyFront) {
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Animated dashed track for selected event
      if (selectedEvent && selectedEvent.track.length > 1) {
        const style = getCategoryStyle(selectedEvent.category.id);
        ctx.save();
        ctx.strokeStyle = style.hex;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.lineDashOffset = -(nowMs * 0.018);
        ctx.beginPath();
        let started = false;
        for (const pt of selectedEvent.track) {
          const p = projectPoint(pt.longitude, pt.latitude, rot.yaw, rot.pitch, cx, cy, radius);
          if (p.z >= 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Plot live event markers
      const visibleMarkers: MarkerPosition[] = [];
      for (const evt of events) {
        const p = projectPoint(
          evt.latest.longitude,
          evt.latest.latitude,
          rot.yaw,
          rot.pitch,
          cx,
          cy,
          radius
        );

        if (p.z < 0.02) continue;

        const style = getCategoryStyle(evt.category.id);
        const isSelected = selectedEvent?.id === evt.id;
        const isHovered = hoveredIdRef.current === evt.id;
        visibleMarkers.push({ event: evt, x: p.x, y: p.y });

        if (isSelected && !reducedMotion) {
          const phase = (nowMs % 2000) / 2000;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7 + phase * 18, 0, Math.PI * 2);
          ctx.strokeStyle = style.hex;
          ctx.globalAlpha = 0.9 * (1 - phase);
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (isSelected || isHovered) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8.8, 0, Math.PI * 2);
          ctx.strokeStyle = '#f6f1e7';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, isSelected ? 5.2 : isHovered ? 4.8 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = style.hex;
        ctx.fill();
        ctx.lineWidth = isSelected ? 1.8 : 1.1;
        ctx.strokeStyle = '#0b1c17';
        ctx.stroke();
      }

      screenMarkersRef.current = visibleMarkers;
      ctx.restore();

      // Subtle glacier-mint rim stroke
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(185, 226, 223, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      frameId = window.requestAnimationFrame(drawFrame);
    }

    frameId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, [events, selectedEvent]);

  function findNearestMarker(clientX: number, clientY: number): { marker: MarkerPosition; width: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let best: MarkerPosition | null = null;
    let bestDist = 14;
    for (const marker of screenMarkersRef.current) {
      const dist = Math.hypot(marker.x - x, marker.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = marker;
      }
    }
    return best ? { marker: best, width: rect.width } : null;
  }

  return (
    <div className="observatory-surface relative flex h-full min-h-[480px] flex-col justify-between lg:min-h-[580px]">
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 px-5 pt-5 sm:px-7 sm:pt-6">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-[#f6f1e7] sm:text-2xl">
            Global Event Map
          </h1>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#e6be6a]">
            Drag to rotate · Click sky for frost · Click marker to inspect
          </p>
        </div>

        <span className="font-mono text-[11px] tabular-nums text-[#b9e2df]">
          {events.length} active markers · {Math.round(zoomLevel * 100)}%
        </span>
      </div>

      <div className="relative z-10 flex flex-1 items-center justify-center px-2 pb-10 pt-2 sm:px-6 sm:pb-12">
        <canvas
          ref={canvasRef}
          className={`h-[330px] w-full select-none sm:h-[400px] lg:h-[430px] ${
            hovered ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          }`}
          onPointerDown={(e) => {
            rotRef.current.dragging = true;
            rotRef.current.lastX = e.clientX;
            rotRef.current.lastY = e.clientY;
            rotRef.current.movedDistance = 0;
            rotRef.current.targetYaw = null;
            rotRef.current.targetPitch = null;
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (rotRef.current.dragging) {
              const dx = e.clientX - rotRef.current.lastX;
              const dy = e.clientY - rotRef.current.lastY;
              // Subtract dx so dragging right rotates the front of the sphere right
              const dragScale = 0.008 / Math.max(0.85, rotRef.current.zoom);
              rotRef.current.yaw -= dx * dragScale;
              rotRef.current.pitch = Math.max(
                -1.15,
                Math.min(1.15, rotRef.current.pitch + dy * dragScale)
              );
              rotRef.current.movedDistance += Math.hypot(dx, dy);
              rotRef.current.lastX = e.clientX;
              rotRef.current.lastY = e.clientY;
              setHovered(null);
            } else {
              const hit = findNearestMarker(e.clientX, e.clientY);
              setHovered(
                hit
                  ? { event: hit.marker.event, x: hit.marker.x, y: hit.marker.y, w: hit.width }
                  : null
              );
            }
          }}
          onPointerUp={(e) => {
            const wasClick = rotRef.current.movedDistance < 5;
            rotRef.current.dragging = false;
            if (wasClick) {
              const hit = findNearestMarker(e.clientX, e.clientY);
              if (hit) onSelectEvent(hit.marker.event);
            }
          }}
          onPointerLeave={() => {
            rotRef.current.dragging = false;
            setHovered(null);
          }}
        />

        {hovered && (
          <div
            className="pointer-events-none absolute z-20 max-w-[230px] border border-[#e6be6a]/65 bg-[#0b1c17]/95 px-3 py-2 shadow-md"
            style={{
              left: `${Math.min(Math.max(hovered.x + 16, 16), Math.max(16, hovered.w - 230))}px`,
              top: `${Math.max(hovered.y - 10, 12)}px`,
            }}
          >
            <p className="truncate font-display text-xs font-semibold text-[#f6f1e7]">
              {hovered.event.title}
            </p>
            <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[#e6be6a]">
              {hovered.event.category.title} · {formatCoords(hovered.event.latest.latitude, hovered.event.latest.longitude)}
            </p>
          </div>
        )}
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#e6be6a]/15 bg-[#0b1c17]/72 px-5 py-3 text-xs text-[#e8e0cf] backdrop-blur-[2px] sm:px-7">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {legendCategories.length > 0 ? (
            legendCategories.map(([id, title]) => {
              const style = getCategoryStyle(id);
              return (
                <span key={id} className="inline-flex items-center gap-1.5 text-[11px]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: style.hex }}
                    aria-hidden="true"
                  />
                  <span>{title}</span>
                </span>
              );
            })
          ) : (
            <span className="text-[11px] text-[#b9e2df]/75">No markers plotted</span>
          )}
        </div>

        <div className="flex items-center divide-x divide-[#e6be6a]/20 border border-[#e6be6a]/28 bg-[#0b1c17]/88">
          {onToggleSnow && (
            <button
              type="button"
              onClick={onToggleSnow}
              aria-pressed={snowEnabled}
              aria-label={snowEnabled ? 'Disable snowfall' : 'Enable snowfall'}
              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-medium transition-colors ${
                snowEnabled
                  ? 'bg-[#e6be6a] text-[#0b1c17] hover:bg-[#f3d99b]'
                  : 'text-[#e8e0cf]/80 hover:bg-[#183d32] hover:text-[#f6f1e7]'
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
              Snow
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out globe"
            className="inline-flex h-8 w-8 items-center justify-center text-[#f6f1e7] transition-colors hover:bg-[#183d32]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in globe"
            className="inline-flex h-8 w-8 items-center justify-center text-[#f6f1e7] transition-colors hover:bg-[#183d32]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsSpinning((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-medium text-[#f6f1e7] transition-colors hover:bg-[#183d32]"
          >
            {isSpinning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {isSpinning ? 'Pause' : 'Rotate'}
          </button>
          <button
            type="button"
            onClick={() => {
              rotRef.current.targetYaw = 0.4;
              rotRef.current.targetPitch = 0.28;
              setZoomLevel(1);
            }}
            aria-label="Reset globe view"
            className="inline-flex h-8 items-center gap-1 whitespace-nowrap px-3 text-xs font-medium text-[#f6f1e7] transition-colors hover:bg-[#183d32]"
          >
            <Compass className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
