import { useEffect, useRef, useState } from 'react';
import { Compass, Pause, Play } from 'lucide-react';
import { formatCoords, getCategoryStyle } from '../lib/eventMeta.ts';
import { WORLD_CONTINENTS } from '../lib/worldLand.ts';
import type { NaturalEvent } from '../types/eonet.ts';

interface EarthGlobeProps {
  events: NaturalEvent[];
  selectedEvent: NaturalEvent | null;
  onSelectEvent: (event: NaturalEvent) => void;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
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

export function EarthGlobe({ events, selectedEvent, onSelectEvent }: EarthGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isSpinning, setIsSpinning] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const rotRef = useRef({
    yaw: -0.4,
    pitch: 0.25,
    targetYaw: null as number | null,
    targetPitch: null as number | null,
    dragging: false,
    lastX: 0,
    lastY: 0,
    movedDistance: 0,
  });

  const screenMarkersRef = useRef<Array<{ event: NaturalEvent; x: number; y: number }>>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const spinningRef = useRef(isSpinning);

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    spinningRef.current = isSpinning;
  }, [isSpinning]);

  // Smoothly turn the 3D globe toward the selected event when clicked in the grid/list
  useEffect(() => {
    if (!selectedEvent) return;
    const { longitude, latitude } = selectedEvent.latest;
    rotRef.current.targetYaw = -longitude * DEG_TO_RAD;
    rotRef.current.targetPitch = Math.max(-0.85, Math.min(0.85, latitude * DEG_TO_RAD));
  }, [selectedEvent?.id]);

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
      if (rot.targetYaw !== null && rot.targetPitch !== null) {
        const diffYaw = Math.atan2(
          Math.sin(rot.targetYaw - rot.yaw),
          Math.cos(rot.targetYaw - rot.yaw)
        );
        const diffPitch = rot.targetPitch - rot.pitch;
        rot.yaw += diffYaw * 0.09;
        rot.pitch += diffPitch * 0.09;
        if (Math.abs(diffYaw) < 0.005 && Math.abs(diffPitch) < 0.005) {
          rot.targetYaw = null;
          rot.targetPitch = null;
        }
      } else if (spinningRef.current && !rot.dragging && !reducedMotion) {
        rot.yaw += 0.0022;
      }

      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.42;

      // Soft outer halo behind the sphere
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.85, cx, cy, radius * 1.15);
      halo.addColorStop(0, 'rgba(14, 165, 233, 0.08)');
      halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Light-theme 3D sphere shading
      const sphereGrad = ctx.createRadialGradient(
        cx - radius * 0.32,
        cy - radius * 0.32,
        radius * 0.1,
        cx,
        cy,
        radius
      );
      sphereGrad.addColorStop(0, '#FFFFFF');
      sphereGrad.addColorStop(0.65, '#F1F5F9');
      sphereGrad.addColorStop(1, '#CBD5E1');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();
      ctx.clip();

      // Latitude & longitude graticule lines on the front hemisphere
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.85;

      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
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

      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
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

      // Simplified continental outlines
      ctx.fillStyle = 'rgba(203, 213, 225, 0.58)';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 1;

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

      // Draw trajectory track for the currently selected event if it has >1 coordinate
      if (selectedEvent && selectedEvent.track.length > 1) {
        const style = getCategoryStyle(selectedEvent.category.id);
        ctx.save();
        ctx.strokeStyle = style.hex;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -(nowMs * 0.02);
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

      // Plot live NASA EONET event markers
      const visibleMarkers: Array<{ event: NaturalEvent; x: number; y: number }> = [];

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
          const pulsePhase = (nowMs % 1800) / 1800;
          const pulseRadius = 6 + pulsePhase * 16;
          ctx.beginPath();
          ctx.arc(p.x, p.y, pulseRadius, 0, Math.PI * 2);
          ctx.strokeStyle = style.hex;
          ctx.globalAlpha = 1 - pulsePhase;
          ctx.lineWidth = 1.75;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, isSelected ? 5.5 : isHovered ? 5 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = style.hex;
        ctx.fill();
        ctx.lineWidth = isSelected ? 2 : 1.25;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }

      screenMarkersRef.current = visibleMarkers;
      ctx.restore();

      // Sphere outer border
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      frameId = window.requestAnimationFrame(drawFrame);
    }

    frameId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, [events, selectedEvent]);

  function findNearestMarker(clientX: number, clientY: number): NaturalEvent | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let best: NaturalEvent | null = null;
    let bestDist = 14;
    for (const marker of screenMarkersRef.current) {
      const dist = Math.hypot(marker.x - x, marker.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = marker.event;
      }
    }
    return best;
  }

  const hoveredEvent = hoveredId ? events.find((e) => e.id === hoveredId) ?? null : null;

  return (
    <div className="relative flex h-full min-h-[340px] flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Interactive 3D Earth View</h2>
          <p className="text-xs text-slate-500">
            Drag to rotate · Click any marker to inspect
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSpinning((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            {isSpinning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isSpinning ? 'Pause' : 'Spin'}
          </button>

          <button
            type="button"
            onClick={() => {
              rotRef.current.targetYaw = -0.4;
              rotRef.current.targetPitch = 0.25;
            }}
            aria-label="Reset globe orientation"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Compass className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="relative my-2 flex flex-1 items-center justify-center">
        <canvas
          ref={canvasRef}
          className={`h-[270px] w-full select-none sm:h-[310px] ${
            hoveredId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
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
              rotRef.current.yaw += dx * 0.008;
              rotRef.current.pitch = Math.max(
                -1.1,
                Math.min(1.1, rotRef.current.pitch + dy * 0.008)
              );
              rotRef.current.movedDistance += Math.hypot(dx, dy);
              rotRef.current.lastX = e.clientX;
              rotRef.current.lastY = e.clientY;
            } else {
              const hit = findNearestMarker(e.clientX, e.clientY);
              setHoveredId(hit?.id ?? null);
            }
          }}
          onPointerUp={(e) => {
            const wasClick = rotRef.current.movedDistance < 5;
            rotRef.current.dragging = false;
            if (wasClick) {
              const hit = findNearestMarker(e.clientX, e.clientY);
              if (hit) onSelectEvent(hit);
            }
          }}
          onPointerLeave={() => {
            rotRef.current.dragging = false;
            setHoveredId(null);
          }}
        />
      </div>

      <div className="flex min-h-[20px] items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
        {hoveredEvent ? (
          <span className="truncate font-medium text-slate-800">
            {hoveredEvent.title} · {hoveredEvent.category.title}
          </span>
        ) : selectedEvent ? (
          <span className="truncate">
            Focused: <strong className="font-medium text-slate-800">{selectedEvent.title}</strong>
          </span>
        ) : (
          <span>Showing {events.length} active Earth events</span>
        )}
        <span className="shrink-0 font-mono tabular-nums text-slate-400">
          {selectedEvent
            ? formatCoords(selectedEvent.latest.latitude, selectedEvent.latest.longitude)
            : `${events.length} markers`}
        </span>
      </div>
    </div>
  );
}
