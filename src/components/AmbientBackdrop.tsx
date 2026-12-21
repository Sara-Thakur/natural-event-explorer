import { useEffect, useRef } from 'react';

interface WebNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  tone: 'teal' | 'ivory';
}

interface FloatingBox {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  opacity: number;
}

export function AmbientBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let frameId = 0;

    const pointer = { x: -9999, y: -9999, active: false };
    let nodes: WebNode[] = [];
    let boxes: FloatingBox[] = [];

    function seedScene() {
      const nodeCount = Math.min(Math.max(Math.floor((width * height) / 21000), 36), 82);
      const boxCount = Math.min(Math.max(Math.floor(width / 140), 7), 14);

      nodes = Array.from({ length: nodeCount }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.38,
        vy: (Math.random() - 0.5) * 0.38,
        radius: 1.1 + Math.random() * 1.4,
        tone: idx % 3 === 0 ? 'ivory' : 'teal',
      }));

      boxes = Array.from({ length: boxCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 16 + Math.random() * 44,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -(0.12 + Math.random() * 0.22),
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.0045,
        opacity: 0.07 + Math.random() * 0.11,
      }));
    }

    function resizeCanvas() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedScene();
    }

    function drawFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric depth gradient on the dark canvas
      const bgGrad = ctx.createRadialGradient(
        width * 0.22,
        height * 0.12,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, '#10202C');
      bgGrad.addColorStop(0.45, '#0B131B');
      bgGrad.addColorStop(1, '#070B10');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Faint floating wireframe boxes drifting upward and slowly rotating
      for (const box of boxes) {
        if (!reducedMotion) {
          box.x += box.vx;
          box.y += box.vy;
          box.angle += box.spin;

          if (box.y + box.size < -20) {
            box.y = height + box.size + 10;
            box.x = Math.random() * width;
          }
          if (box.x < -box.size - 20) box.x = width + box.size;
          if (box.x > width + box.size + 20) box.x = -box.size;
        }

        ctx.save();
        ctx.translate(box.x, box.y);
        ctx.rotate(box.angle);

        const half = box.size / 2;
        ctx.strokeStyle = `rgba(110, 178, 198, ${box.opacity.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(-half, -half, box.size, box.size);

        // Subtle inner offset square for a gentle wireframe-cube feel
        const inner = half * 0.58;
        ctx.strokeStyle = `rgba(226, 220, 206, ${(box.opacity * 0.55).toFixed(3)})`;
        ctx.strokeRect(-inner + 3, -inner - 3, inner * 2, inner * 2);

        ctx.restore();
      }

      // Move spider-web / constellation nodes
      const maxLinkDist = width < 640 ? 105 : 145;
      for (const node of nodes) {
        if (!reducedMotion) {
          node.x += node.vx;
          node.y += node.vy;

          if (node.x < 0 || node.x > width) node.vx *= -1;
          if (node.y < 0 || node.y > height) node.vy *= -1;
        }
      }

      // Connect nearby nodes with fine spider-web strands
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);

          if (dist < maxLinkDist) {
            const strength = 1 - dist / maxLinkDist;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(112, 178, 198, ${(strength * 0.24).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }

        // Interactive silk strand toward pointer
        if (pointer.active) {
          const pdx = a.x - pointer.x;
          const pdy = a.y - pointer.y;
          const pdist = Math.hypot(pdx, pdy);
          const cursorRange = 175;
          if (pdist < cursorRange) {
            const strength = 1 - pdist / cursorRange;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = `rgba(226, 220, 206, ${(strength * 0.34).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
        ctx.fillStyle =
          a.tone === 'ivory' ? 'rgba(232, 226, 212, 0.55)' : 'rgba(91, 181, 208, 0.65)';
        ctx.fill();
      }

      if (!reducedMotion) {
        frameId = window.requestAnimationFrame(drawFrame);
      }
    }

    function handleMove(event: PointerEvent) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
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
    drawFrame();

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
