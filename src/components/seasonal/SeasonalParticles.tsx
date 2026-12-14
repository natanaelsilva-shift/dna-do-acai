"use client";

import { useEffect, useRef } from "react";
import type { SeasonId } from "@/data/seasonal";
import { detectExperienceTier } from "@/hooks/useExperienceTier";

// Neve suave (Natal) ou confete e brilhos dourados (Ano Novo) caindo atrás do
// conteúdo. Fica desligado com "reduzir movimento", economia de dados ou
// aparelho fraco, e pausa quando sai da tela ou a aba fica em segundo plano.

type Shape = "dot" | "star" | "confetti";

type Particle = {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  sway: number;
  phase: number;
  alpha: number;
  rotation: number;
  spin: number;
  color: string;
  shape: Shape;
};

const palettes: Record<SeasonId, { color: string; shape: Shape; weight: number }[]> = {
  natal: [
    { color: "#ffffff", shape: "dot", weight: 0.78 },
    { color: "#f3d27a", shape: "star", weight: 0.14 },
    { color: "#f6f0e6", shape: "star", weight: 0.08 },
  ],
  "ano-novo": [
    { color: "#f3d27a", shape: "confetti", weight: 0.34 },
    { color: "#d7a948", shape: "confetti", weight: 0.2 },
    { color: "#fff4d6", shape: "star", weight: 0.22 },
    { color: "#b98ac4", shape: "confetti", weight: 0.1 },
    { color: "#ffffff", shape: "dot", weight: 0.14 },
  ],
};

function pick(season: SeasonId) {
  const roll = Math.random();
  let total = 0;
  for (const entry of palettes[season]) {
    total += entry.weight;
    if (roll <= total) return entry;
  }
  return palettes[season][0];
}

function drawStar(ctx: CanvasRenderingContext2D, size: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 === 0 ? size : size * 0.32;
    const angle = (Math.PI / 4) * i;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

export function SeasonalParticles({
  season,
  density = 1,
  className = "",
}: {
  season: SeasonId;
  density?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const tier = detectExperienceTier();
    if (tier === "low") return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const target = canvas;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    // Floco macio pré-desenhado uma vez por cor (mais barato que gradiente por frame).
    const sprites = new Map<string, HTMLCanvasElement>();
    function sprite(color: string) {
      let image = sprites.get(color);
      if (image) return image;
      image = document.createElement("canvas");
      image.width = image.height = 48;
      const paint = image.getContext("2d");
      if (paint) {
        const glow = paint.createRadialGradient(24, 24, 0, 24, 24, 24);
        glow.addColorStop(0, color);
        glow.addColorStop(0.28, color);
        glow.addColorStop(0.5, `${color}66`);
        glow.addColorStop(1, `${color}00`);
        paint.fillStyle = glow;
        paint.fillRect(0, 0, 48, 48);
      }
      sprites.set(color, image);
      return image;
    }
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let frame = 0;
    let last = 0;
    let inView = true;

    function create(anywhere: boolean): Particle {
      const kind = pick(season);
      const big = kind.shape === "dot" ? Math.random() ** 2.2 : Math.random();
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -12 - Math.random() * 40,
        size: kind.shape === "dot" ? 0.8 + big * 2.4 : kind.shape === "star" ? 2.2 + big * 3 : 2.5 + big * 2.5,
        speed: kind.shape === "confetti" ? 34 + Math.random() * 34 : kind.shape === "star" ? 10 + Math.random() * 14 : 14 + big * 30,
        drift: 6 + Math.random() * 18,
        sway: 0.4 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        alpha: kind.shape === "dot" ? 0.25 + big * 0.55 : 0.55 + Math.random() * 0.4,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 5,
        color: kind.color,
        shape: kind.shape,
      };
    }

    function resize() {
      const rect = target.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      target.width = Math.round(width * ratio);
      target.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const perArea = season === "natal" ? 15000 : 19000;
      const count = Math.round(Math.min(80, (width * height) / perArea) * (tier === "high" ? 1 : 0.55) * density);
      if (particles.length > count) particles = particles.slice(0, count);
      while (particles.length < count) particles.push(create(true));
    }

    function draw(time: number) {
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
      last = time;
      ctx.clearRect(0, 0, width, height);
      const seconds = time / 1000;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.speed * dt;
        p.x += Math.sin(seconds * p.sway + p.phase) * p.drift * dt;
        p.rotation += p.spin * dt;
        if (p.y - p.size > height || p.x < -20 || p.x > width + 20) {
          particles[i] = create(false);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.color;
        if (p.shape === "dot") {
          const radius = p.size * 2.6;
          ctx.globalAlpha = p.alpha;
          ctx.drawImage(sprite(p.color), -radius, -radius, radius * 2, radius * 2);
        } else if (p.shape === "star") {
          ctx.globalAlpha = p.alpha * (0.55 + 0.45 * Math.sin(seconds * 3 + p.phase));
          ctx.rotate(p.rotation * 0.2);
          drawStar(ctx, p.size);
        } else {
          ctx.globalAlpha = p.alpha;
          ctx.rotate(p.rotation);
          // Achata com o giro para parecer papel virando.
          ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(p.rotation * 1.7)));
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        }
        ctx.restore();
      }

      frame = requestAnimationFrame(draw);
    }

    function start() {
      if (frame || !inView || document.visibilityState !== "visible") return;
      last = 0;
      frame = requestAnimationFrame(draw);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(target);
    const viewObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    });
    viewObserver.observe(target);
    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    start();

    return () => {
      stop();
      sizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [season, density]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
