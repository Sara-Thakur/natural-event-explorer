import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  layer: 0 | 1 | 2;
  crystal: boolean;
  spin: number;
  angle: number;
}

interface BurstFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  angle: number;
  spin: number;
  gold: boolean;
}

interface Iceberg {
  x: number;
  width: number;
  height: number;
  speed: number;
  bobPhase: number;
  bobAmp: number;
  peakSkew: number;
  opacity: number;
}

interface SmokePuff {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface AmbientBackdropProps {
  snowEnabled?: boolean;
}

function drawSixPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i < 3; i += 1) {
    const rad = (i * Math.PI) / 3;
    const dx = Math.cos(rad) * radius;
    const dy = Math.sin(rad) * radius;
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
  }
  ctx.stroke();
  ctx.restore();
}

export function AmbientBackdrop({ snowEnabled = true }: AmbientBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snowEnabledRef = useRef(snowEnabled);

  useEffect(() => {
    snowEnabledRef.current = snowEnabled;
  }, [snowEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 900;
    let height = 560;
    let frameId = 0;
    let startMs = performance.now();
    let nextStarMs = startMs + 4200;
    let smokeTimer = 0;

    const pointer = { x: -9999, y: -9999, vx: 0, active: false };
    let flakes: Snowflake[] = [];
    let bursts: BurstFlake[] = [];
    let icebergs: Iceberg[] = [];
    let smoke: SmokePuff[] = [];
    let shootingStar: ShootingStar | null = null;
    let stars: Array<{ x: number; y: number; r: number; phase: number; warm: boolean }> = [];

    function seedScene() {
      const flakeCount = Math.min(Math.max(Math.floor((width * height) / 5800), 70), 150);
      flakes = Array.from({ length: flakeCount }, (_, idx) => {
        const layer = (idx % 3) as 0 | 1 | 2;
        const speedBase = layer === 0 ? 0.34 : layer === 1 ? 0.72 : 1.22;
        const radiusBase = layer === 0 ? 0.9 : layer === 1 ? 1.55 : 2.3;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          radius: radiusBase + Math.random() * (layer === 2 ? 1.4 : 0.7),
          speedY: speedBase + Math.random() * 0.42,
          speedX: (Math.random() - 0.5) * 0.28,
          swayAmp: 0.25 + Math.random() * 0.55,
          swayFreq: 0.0008 + Math.random() * 0.0012,
          phase: Math.random() * Math.PI * 2,
          opacity:
            layer === 0
              ? 0.34 + Math.random() * 0.2
              : layer === 1
                ? 0.52 + Math.random() * 0.26
                : 0.7 + Math.random() * 0.26,
          layer,
          crystal: layer === 2 && idx % 5 === 0,
          spin: (Math.random() - 0.5) * 0.015,
          angle: Math.random() * Math.PI,
        };
      });

      const bergCount = Math.max(4, Math.min(Math.floor(width / 185), 7));
      icebergs = Array.from({ length: bergCount }, (_, idx) => {
        const scale = 0.68 + Math.random() * 0.68;
        return {
          x: (width / bergCount) * idx + Math.random() * 55,
          width: 76 * scale,
          height: 32 * scale,
          speed: 0.09 + Math.random() * 0.14,
          bobPhase: Math.random() * Math.PI * 2,
          bobAmp: 1.4 + Math.random() * 1.9,
          peakSkew: (Math.random() - 0.5) * 0.35,
          opacity: 0.35 + Math.random() * 0.34,
        };
      });

      stars = Array.from({ length: Math.min(54, Math.floor(width / 16)) }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * (height * 0.62),
        r: 0.65 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        warm: idx % 3 === 0,
      }));
    }

    function resizeCanvas() {
      if (!canvas || !ctx) return;
      const parent = canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(320, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedScene();
    }

    function drawAurora(timeSec: number) {
      if (!ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const ribbons = [
        { yBase: height * 0.17, amp: 24, freq: 0.0052, speed: 0.28, color: 'rgba(111, 204, 178, 0.15)', h: 95 },
        { yBase: height * 0.24, amp: 30, freq: 0.0042, speed: -0.22, color: 'rgba(185, 226, 223, 0.12)', h: 112 },
        { yBase: height * 0.14, amp: 18, freq: 0.0068, speed: 0.19, color: 'rgba(230, 190, 106, 0.065)', h: 72 },
      ];

      for (const r of ribbons) {
        const grad = ctx.createLinearGradient(0, r.yBase - r.h * 0.5, 0, r.yBase + r.h);
        grad.addColorStop(0, 'rgba(185, 226, 223, 0)');
        grad.addColorStop(0.45, r.color);
        grad.addColorStop(1, 'rgba(11, 28, 23, 0)');

        ctx.beginPath();
        ctx.moveTo(0, r.yBase + r.h);
        for (let x = 0; x <= width; x += 28) {
          const wave =
            Math.sin(x * r.freq + timeSec * r.speed) * r.amp +
            Math.cos(x * r.freq * 1.7 - timeSec * r.speed * 0.8) * (r.amp * 0.4);
          ctx.lineTo(x, r.yBase + wave);
        }
        ctx.lineTo(width, r.yBase + r.h);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.restore();
    }

    function drawPineTree(x: number, baseY: number, treeW: number, treeH: number, snow: boolean) {
      if (!ctx) return;
      ctx.fillStyle = '#0f2820';
      ctx.beginPath();
      ctx.moveTo(x, baseY - treeH);
      ctx.lineTo(x - treeW * 0.36, baseY - treeH * 0.56);
      ctx.lineTo(x - treeW * 0.18, baseY - treeH * 0.56);
      ctx.lineTo(x - treeW * 0.46, baseY - treeH * 0.24);
      ctx.lineTo(x - treeW * 0.24, baseY - treeH * 0.24);
      ctx.lineTo(x - treeW * 0.54, baseY);
      ctx.lineTo(x + treeW * 0.54, baseY);
      ctx.lineTo(x + treeW * 0.24, baseY - treeH * 0.24);
      ctx.lineTo(x + treeW * 0.46, baseY - treeH * 0.24);
      ctx.lineTo(x + treeW * 0.18, baseY - treeH * 0.56);
      ctx.lineTo(x + treeW * 0.36, baseY - treeH * 0.56);
      ctx.closePath();
      ctx.fill();

      if (snow) {
        ctx.fillStyle = 'rgba(246, 241, 231, 0.42)';
        ctx.beginPath();
        ctx.moveTo(x, baseY - treeH);
        ctx.lineTo(x - treeW * 0.18, baseY - treeH * 0.72);
        ctx.lineTo(x + treeW * 0.18, baseY - treeH * 0.72);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawNordicBanks(horizonY: number, timeSec: number) {
      if (!ctx) return;

      // Subtle snow bank on far left with glowing tiny Nordic cabin
      if (width > 520) {
        const bankY = horizonY + 2;
        ctx.fillStyle = 'rgba(246, 241, 231, 0.12)';
        ctx.beginPath();
        ctx.moveTo(0, bankY + 20);
        ctx.lineTo(0, bankY - 10);
        ctx.quadraticCurveTo(75, bankY - 18, 138, bankY + 6);
        ctx.lineTo(0, bankY + 20);
        ctx.closePath();
        ctx.fill();

        drawPineTree(24, bankY - 2, 26, 46, true);
        drawPineTree(46, bankY, 20, 34, true);
        drawPineTree(112, bankY + 2, 18, 30, false);

        // Tiny wooden cabin silhouette with warm glowing windows
        const cabX = 68;
        const cabY = bankY - 2;
        ctx.fillStyle = '#182420';
        ctx.fillRect(cabX, cabY - 16, 28, 16);
        // Chimney
        ctx.fillRect(cabX + 19, cabY - 28, 5, 10);
        // Snow-covered pitched roof
        ctx.fillStyle = '#2d1c1b';
        ctx.beginPath();
        ctx.moveTo(cabX - 4, cabY - 16);
        ctx.lineTo(cabX + 14, cabY - 29);
        ctx.lineTo(cabX + 32, cabY - 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 241, 231, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cabX - 3, cabY - 16.5);
        ctx.lineTo(cabX + 14, cabY - 29);
        ctx.lineTo(cabX + 31, cabY - 16.5);
        ctx.stroke();

        // Warm golden flickering windows
        const glow = 0.72 + Math.sin(timeSec * 3.1) * 0.14;
        const winGrad = ctx.createRadialGradient(cabX + 14, cabY - 8, 2, cabX + 14, cabY - 8, 22);
        winGrad.addColorStop(0, `rgba(230, 190, 106, ${(glow * 0.42).toFixed(3)})`);
        winGrad.addColorStop(1, 'rgba(230, 190, 106, 0)');
        ctx.fillStyle = winGrad;
        ctx.beginPath();
        ctx.arc(cabX + 14, cabY - 8, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(243, 217, 155, ${glow.toFixed(3)})`;
        ctx.fillRect(cabX + 5, cabY - 12, 6, 6);
        ctx.fillRect(cabX + 17, cabY - 12, 6, 6);

        // Rising smoke puffs from chimney
        if (!reducedMotion) {
          smokeTimer += 1;
          if (smokeTimer % 18 === 0) {
            smoke.push({
              x: cabX + 21.5,
              y: cabY - 30,
              r: 2.2,
              life: 0,
              maxLife: 110,
              vx: 0.18 + Math.random() * 0.18,
              vy: -0.32 - Math.random() * 0.14,
            });
          }
        }
        for (let i = smoke.length - 1; i >= 0; i -= 1) {
          const p = smoke[i];
          p.x += p.vx;
          p.y += p.vy;
          p.r += 0.05;
          p.life += 1;
          const a = Math.max(0, (1 - p.life / p.maxLife) * 0.25);
          ctx.fillStyle = `rgba(246, 241, 231, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          if (p.life >= p.maxLife) smoke.splice(i, 1);
        }

        // Far right spruce cluster
        drawPineTree(width - 28, bankY - 1, 28, 48, true);
        drawPineTree(width - 54, bankY + 2, 22, 36, true);
        drawPineTree(width - 78, bankY + 3, 16, 26, false);
        // Tiny golden star topper on rightmost tall spruce
        ctx.fillStyle = 'rgba(230, 190, 106, 0.9)';
        ctx.beginPath();
        ctx.arc(width - 28, bankY - 50, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawIcebergs(timeSec: number) {
      if (!ctx) return;
      const horizonY = height - 86;

      // Deep glacial evergreen sea sheen band
      const seaGrad = ctx.createLinearGradient(0, horizonY - 6, 0, height);
      seaGrad.addColorStop(0, 'rgba(111, 168, 162, 0.05)');
      seaGrad.addColorStop(0.28, 'rgba(24, 61, 50, 0.42)');
      seaGrad.addColorStop(1, 'rgba(11, 28, 23, 0.88)');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, horizonY - 6, width, height - horizonY + 6);

      // Gentle drifting shimmer line on waterline
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (let x = 0; x <= width; x += 32) {
        const ripple = Math.sin(x * 0.025 + timeSec * 1.1) * 1.5;
        ctx.lineTo(x, horizonY + ripple);
      }
      ctx.strokeStyle = 'rgba(185, 226, 223, 0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();

      for (const berg of icebergs) {
        if (!reducedMotion) {
          berg.x += berg.speed;
          if (berg.x - berg.width > width + 30) {
            berg.x = -berg.width - 20;
          }
        }

        const bob = reducedMotion ? 0 : Math.sin(timeSec * 0.9 + berg.bobPhase) * berg.bobAmp;
        const baseY = horizonY + bob;
        const halfW = berg.width / 2;
        const peakX = berg.x + berg.width * berg.peakSkew;
        const peakY = baseY - berg.height;
        const shoulderX = berg.x + halfW * 0.36;
        const shoulderY = baseY - berg.height * 0.56;

        ctx.save();
        ctx.globalAlpha = berg.opacity;

        // Lit left facet (#f6f1e7 -> #b9e2df)
        const leftGrad = ctx.createLinearGradient(berg.x - halfW, peakY, peakX, baseY);
        leftGrad.addColorStop(0, '#f6f1e7');
        leftGrad.addColorStop(1, '#b9e2df');
        ctx.fillStyle = leftGrad;
        ctx.beginPath();
        ctx.moveTo(berg.x - halfW, baseY);
        ctx.lineTo(berg.x - halfW * 0.62, baseY - berg.height * 0.42);
        ctx.lineTo(peakX, peakY);
        ctx.lineTo(berg.x + halfW * 0.08, baseY);
        ctx.closePath();
        ctx.fill();

        // Shaded right facet (#6fa8a2 -> #183d32)
        const rightGrad = ctx.createLinearGradient(peakX, peakY, berg.x + halfW, baseY);
        rightGrad.addColorStop(0, '#6fa8a2');
        rightGrad.addColorStop(1, '#183d32');
        ctx.fillStyle = rightGrad;
        ctx.beginPath();
        ctx.moveTo(peakX, peakY);
        ctx.lineTo(shoulderX, shoulderY);
        ctx.lineTo(berg.x + halfW, baseY);
        ctx.lineTo(berg.x + halfW * 0.08, baseY);
        ctx.closePath();
        ctx.fill();

        // Crisp submerged reflection
        ctx.fillStyle = 'rgba(185, 226, 223, 0.13)';
        ctx.beginPath();
        ctx.moveTo(berg.x - halfW * 0.92, baseY + 1);
        ctx.lineTo(berg.x + halfW * 0.92, baseY + 1);
        ctx.lineTo(peakX, baseY + berg.height * 0.45);
        ctx.closePath();
        ctx.fill();

        // Waterline frost highlight
        ctx.strokeStyle = 'rgba(246, 241, 231, 0.55)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(berg.x - halfW, baseY);
        ctx.lineTo(berg.x + halfW, baseY);
        ctx.stroke();

        ctx.restore();
      }

      drawNordicBanks(horizonY, timeSec);
    }

    function drawFrame(nowMs: number) {
      if (!ctx) return;
      const timeSec = (nowMs - startMs) * 0.001;
      ctx.clearRect(0, 0, width, height);

      // Rich Midnight Pine night sky gradient (#1b4437 -> #102820 -> #0b1c17)
      const bgGrad = ctx.createRadialGradient(
        width * 0.48,
        height * 0.42,
        30,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.86
      );
      bgGrad.addColorStop(0, '#1b4437');
      bgGrad.addColorStop(0.55, '#102820');
      bgGrad.addColorStop(1, '#0b1c17');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Twinkling winter stars in warm champagne gold & frost ivory
      for (const s of stars) {
        const twinkle = reducedMotion ? 0.55 : 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 1.45 + s.phase));
        ctx.fillStyle = s.warm
          ? `rgba(230, 190, 106, ${(twinkle * 0.78).toFixed(3)})`
          : `rgba(246, 241, 231, ${(twinkle * 0.68).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Northern lights aurora ribbons
      drawAurora(timeSec);

      // Occasional gentle golden shooting star across upper sky
      if (!reducedMotion && !shootingStar && nowMs > nextStarMs) {
        shootingStar = {
          x: width * (0.1 + Math.random() * 0.45),
          y: height * (0.06 + Math.random() * 0.16),
          vx: 5.2 + Math.random() * 2.2,
          vy: 1.5 + Math.random() * 0.9,
          life: 0,
          maxLife: 48,
        };
        nextStarMs = nowMs + 8500 + Math.random() * 6500;
      }

      if (shootingStar) {
        const st = shootingStar;
        st.x += st.vx;
        st.y += st.vy;
        st.life += 1;
        const alpha = Math.sin((st.life / st.maxLife) * Math.PI);
        const tailGrad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 11, st.y - st.vy * 11);
        tailGrad.addColorStop(0, `rgba(243, 217, 155, ${(alpha * 0.92).toFixed(3)})`);
        tailGrad.addColorStop(1, 'rgba(243, 217, 155, 0)');
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 11, st.y - st.vy * 11);
        ctx.stroke();

        ctx.fillStyle = `rgba(246, 241, 231, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 1.8, 0, Math.PI * 2);
        ctx.fill();

        if (st.life >= st.maxLife) shootingStar = null;
      }

      // Drifting faceted icebergs + glowing Nordic cabin & spruce banks
      drawIcebergs(timeSec);

      // Snowfall layers + interactive breeze push
      if (snowEnabledRef.current) {
        for (const f of flakes) {
          if (!reducedMotion) {
            const sway = Math.sin(nowMs * f.swayFreq + f.phase) * f.swayAmp;
            f.x += f.speedX + sway * 0.65;
            f.y += f.speedY;
            f.angle += f.spin;

            if (pointer.active) {
              const dx = f.x - pointer.x;
              const dy = f.y - pointer.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 115 && dist > 1) {
                const push = (1 - dist / 115) * (f.layer === 2 ? 1.5 : 0.85);
                f.x += (dx / dist) * push + pointer.vx * 0.045;
                f.y += (dy / dist) * (push * 0.35);
              }
            }

            if (f.y > height + 8) {
              f.y = -8;
              f.x = Math.random() * width;
            }
            if (f.x > width + 10) f.x = -8;
            if (f.x < -10) f.x = width + 8;
          }

          if (f.crystal) {
            drawSixPointStar(
              ctx,
              f.x,
              f.y,
              f.radius * 2.1,
              f.angle,
              `rgba(246, 241, 231, ${f.opacity.toFixed(3)})`
            );
          } else {
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(246, 241, 231, ${f.opacity.toFixed(3)})`;
            ctx.fill();
          }
        }
      }

      // Interactive gold & glacier-ice click burst flakes
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.024;
        b.angle += b.spin;
        b.life -= 1;

        const alpha = Math.max(0, b.life / b.maxLife);
        drawSixPointStar(
          ctx,
          b.x,
          b.y,
          b.size,
          b.angle,
          b.gold
            ? `rgba(230, 190, 106, ${(alpha * 0.92).toFixed(3)})`
            : `rgba(185, 226, 223, ${(alpha * 0.9).toFixed(3)})`
        );

        if (b.life <= 0) {
          bursts.splice(i, 1);
        }
      }

      pointer.vx *= 0.88;

      if (!reducedMotion) {
        frameId = window.requestAnimationFrame(drawFrame);
      }
    }

    function handleMove(event: PointerEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
        pointer.vx = pointer.active ? x - pointer.x : 0;
        pointer.x = x;
        pointer.y = y;
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    }

    function handleClickBurst(event: PointerEvent) {
      if (!canvas || reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < 0 || x > rect.width || y < 0 || y > rect.height) return;

      for (let i = 0; i < 14; i += 1) {
        const theta = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.3;
        const speed = 0.8 + Math.random() * 2;
        bursts.push({
          x,
          y,
          vx: Math.cos(theta) * speed,
          vy: Math.sin(theta) * speed - 0.45,
          life: 44 + Math.floor(Math.random() * 20),
          maxLife: 64,
          size: 3 + Math.random() * 4,
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.08,
          gold: i % 2 === 0,
        });
      }
    }

    function handleLeave() {
      pointer.active = false;
    }

    function handleVisibility() {
      if (document.hidden) {
        window.cancelAnimationFrame(frameId);
      } else if (!reducedMotion) {
        window.cancelAnimationFrame(frameId);
        frameId = window.requestAnimationFrame(drawFrame);
      }
    }

    resizeCanvas();
    drawFrame(performance.now());

    const parent = canvas.parentElement;
    const ro = typeof ResizeObserver !== 'undefined' && parent ? new ResizeObserver(resizeCanvas) : null;
    if (ro && parent) ro.observe(parent);

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerdown', handleClickBurst, { passive: true });
    document.addEventListener('pointerleave', handleLeave);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(frameId);
      ro?.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleClickBurst);
      document.removeEventListener('pointerleave', handleLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}
