"use client";

import { useEffect, useRef } from "react";

export function EmberCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    interface Particle { x: number; y: number; r: number; s: number; a: number }
    let particles: Particle[] = [];
    let w = 0, h = 0;

    function resize() {
      w = canvas!.width = innerWidth * devicePixelRatio;
      h = canvas!.height = innerHeight * devicePixelRatio;
      particles = Array.from({ length: 48 }, () => ({
        x: Math.random() * w,
        y: h * (0.5 + Math.random() * 0.5),
        r: (1 + Math.random() * 2.8) * devicePixelRatio,
        s: (0.12 + Math.random() * 0.42) * devicePixelRatio,
        a: 0.1 + Math.random() * 0.32,
      }));
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.y -= p.s;
        p.x += Math.sin(p.y * 0.004) * 0.18;
        if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
        const g = ctx!.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 8);
        g.addColorStop(0, `rgba(232,149,74,${p.a})`);
        g.addColorStop(1, "rgba(232,149,74,0)");
        ctx!.fillStyle = g;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r * 8, 0, Math.PI * 2);
        ctx!.fill();
      }
      animId = requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="fixed inset-0 w-full h-full pointer-events-none z-0 mix-blend-screen opacity-80"
    />
  );
}
