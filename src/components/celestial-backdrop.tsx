"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { useTheme } from "./theme-provider";

interface Star {
  x: number;
  y: number;
  r: number;
  depth: number;
  phase: number;
  speed: number;
  warm: boolean;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const NOISE_URI =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.27  0 0 0 0 0.15  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/**
 * Fixed, full-viewport sky that sits behind every screen:
 * - canvas starfield with pointer parallax, twinkle, and (at night) the odd meteor
 * - a faint engraved orrery / graticule drifting in the corner
 * - parchment grain (light) or vignette (dark)
 */
export function CelestialBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme, mounted } = useTheme();
  const reduceMotion = useReducedMotion();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mounted) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars: Star[] = [];
    const meteors: Meteor[] = [];
    let raf = 0;
    let lastFrame = 0;
    let nextMeteorAt = performance.now() + 6000 + Math.random() * 10000;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const starColor =
      getComputedStyle(document.documentElement).getPropertyValue("--star").trim() ||
      (isDark ? "rgba(240,232,210,0.9)" : "rgba(52,44,30,0.55)");
    const warmColor = isDark ? "rgba(244, 205, 131, 0.95)" : "rgba(154, 111, 34, 0.6)";

    const seed = () => {
      const density = isDark ? 4200 : 7800;
      const count = Math.max(70, Math.min(360, Math.round((width * height) / density)));
      stars = Array.from({ length: count }, () => {
        const depth = 0.15 + Math.random() * 0.85;
        return {
          x: Math.random(),
          y: Math.random(),
          r: (isDark ? 0.35 : 0.3) + Math.pow(Math.random(), 3) * (isDark ? 1.5 : 1.1) * depth,
          depth,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 1.4,
          warm: Math.random() < 0.12,
        };
      });
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (reduceMotion) draw(0);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      for (const s of stars) {
        const twinkle = reduceMotion ? 1 : 0.6 + 0.4 * Math.sin(t * 0.001 * s.speed + s.phase);
        const px = s.x * width + pointer.x * 18 * s.depth;
        const py = s.y * height + pointer.y * 18 * s.depth;
        ctx.globalAlpha = (isDark ? 0.35 + 0.65 * s.depth : 0.25 + 0.5 * s.depth) * twinkle;
        ctx.fillStyle = s.warm ? warmColor : starColor;
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();

        // Brightest stars get a soft cross-flare at night.
        if (isDark && s.r > 1.35) {
          ctx.globalAlpha *= 0.35;
          ctx.fillRect(px - s.r * 3, py - 0.25, s.r * 6, 0.5);
          ctx.fillRect(px - 0.25, py - s.r * 3, 0.5, s.r * 6);
        }
      }

      if (isDark && !reduceMotion) {
        if (t > nextMeteorAt) {
          const angle = Math.PI * (0.15 + Math.random() * 0.15);
          const speed = 9 + Math.random() * 5;
          meteors.push({
            x: Math.random() * width * 0.8,
            y: Math.random() * height * 0.35,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 55 + Math.random() * 25,
          });
          nextMeteorAt = t + 14000 + Math.random() * 22000;
        }
        for (let i = meteors.length - 1; i >= 0; i -= 1) {
          const m = meteors[i];
          m.life += 1;
          m.x += m.vx;
          m.y += m.vy;
          const p = m.life / m.maxLife;
          const alpha = Math.sin(Math.PI * Math.min(p, 1)) * 0.85;
          const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 9, m.y - m.vy * 9);
          grad.addColorStop(0, `rgba(255, 244, 220, ${alpha})`);
          grad.addColorStop(1, "rgba(255, 244, 220, 0)");
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.vx * 9, m.y - m.vy * 9);
          ctx.stroke();
          if (m.life >= m.maxLife) meteors.splice(i, 1);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      // ~40fps is plenty for a background and saves battery.
      if (t - lastFrame < 24) return;
      lastFrame = t;
      draw(t);
    };

    const onPointer = (e: PointerEvent) => {
      pointer.tx = (e.clientX / width - 0.5) * -1;
      pointer.ty = (e.clientY / height - 0.5) * -1;
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduceMotion) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
    };
  }, [isDark, mounted, reduceMotion]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Night gradient / parchment wash */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "radial-gradient(120% 80% at 85% -10%, rgba(81, 96, 192, 0.18), transparent 60%), radial-gradient(90% 70% at -10% 110%, rgba(226, 183, 100, 0.07), transparent 60%)"
            : "radial-gradient(120% 80% at 85% -10%, rgba(193, 143, 53, 0.12), transparent 60%), radial-gradient(90% 70% at -10% 110%, rgba(54, 65, 130, 0.06), transparent 60%)",
        }}
      />

      <canvas ref={canvasRef} className="absolute inset-0" />

      <EngravedOrrery />

      {/* Parchment grain (light) */}
      {!isDark && (
        <div
          className="absolute inset-0 opacity-[0.22] mix-blend-multiply"
          style={{ backgroundImage: NOISE_URI }}
        />
      )}

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(130% 100% at 50% 40%, transparent 55%, var(--vignette))" }}
      />
    </div>
  );
}

const RINGS = [150, 250, 360, 480, 620, 780];

/** Huge, faint astronomical chart drifting in the top-right corner. */
function EngravedOrrery() {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  const meridians = Array.from({ length: 12 }, (_, i) => i * 15);
  const origin = { transformOrigin: "800px 800px", transformBox: "view-box" as const };

  return (
    <svg
      viewBox="0 0 1600 1600"
      className="absolute -top-[62vmax] -right-[58vmax] h-[125vmax] w-[125vmax] md:-top-[52vmax] md:-right-[48vmax]"
      fill="none"
    >
      <g className="animate-orbit-slow" style={origin}>
        {RINGS.map((r, i) => (
          <circle
            key={r}
            cx="800"
            cy="800"
            r={r}
            stroke={i === 3 ? "var(--chart-line-strong)" : "var(--chart-line)"}
            strokeWidth={i === 3 ? 1.4 : 1}
            strokeDasharray={i === 1 ? "2 7" : i === 4 ? "14 10" : undefined}
          />
        ))}
        {meridians.map((deg) => (
          <line
            key={deg}
            x1="800"
            y1="20"
            x2="800"
            y2="1580"
            stroke="var(--chart-line)"
            strokeWidth="0.8"
            transform={`rotate(${deg} 800 800)`}
          />
        ))}
        {ticks.map((deg) => (
          <line
            key={deg}
            x1="800"
            y1={800 - 480}
            x2="800"
            y2={800 - 480 + (deg % 30 === 0 ? 18 : 8)}
            stroke="var(--chart-line-strong)"
            strokeWidth="1"
            transform={`rotate(${deg} 800 800)`}
          />
        ))}
      </g>

      {/* Faint bodies riding the stage orbits */}
      <g style={{ ...origin, animation: "orbit-spin 90s linear infinite" }}>
        <circle cx={800 + 150} cy="800" r="5" fill="var(--day0)" opacity="0.35" />
      </g>
      <g style={{ ...origin, animation: "orbit-spin 150s linear infinite reverse" }}>
        <circle cx="800" cy={800 - 250} r="6" fill="var(--day3)" opacity="0.3" />
      </g>
      <g style={{ ...origin, animation: "orbit-spin 220s linear infinite" }}>
        <circle cx={800 - 360} cy="800" r="7" fill="var(--weekly)" opacity="0.28" />
      </g>
      <g style={{ ...origin, animation: "orbit-spin 340s linear infinite" }}>
        <circle cx="800" cy={800 + 620} r="8" fill="var(--monthly)" opacity="0.26" />
      </g>
      <circle cx="800" cy="800" r="9" fill="var(--brass)" opacity="0.25" />
    </svg>
  );
}
