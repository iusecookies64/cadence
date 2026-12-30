"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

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

/** A separate star layer keeps the painted landscape still as the pointer moves. */
export function CelestialBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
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

    const starColor = "#fffbed";
    const warmColor = "#ffca6b";

    const seed = () => {
      const density = 6600;
      const count = Math.max(70, Math.min(360, Math.round((width * height) / density)));
      stars = Array.from({ length: count }, () => {
        const depth = 0.15 + Math.random() * 0.85;
        return {
          x: Math.random(),
          y: Math.random(),
          r: 0.35 + Math.pow(Math.random(), 3) * 1.5 * depth,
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
        ctx.globalAlpha = (0.35 + 0.65 * s.depth) * twinkle;
        ctx.fillStyle = s.warm ? warmColor : starColor;
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();

        // Brightest stars get a soft cross-flare at night.
        if (s.r > 1.35) {
          ctx.globalAlpha *= 0.35;
          ctx.fillRect(px - s.r * 3, py - 0.25, s.r * 6, 0.5);
          ctx.fillRect(px - 0.25, py - s.r * 3, 0.5, s.r * 6);
        }
      }

      if (!reduceMotion) {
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
  }, [reduceMotion]);

  return (
    <div aria-hidden="true" className="sky-world">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
