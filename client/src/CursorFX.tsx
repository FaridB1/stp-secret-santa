import { useEffect, useRef } from 'react';

// Kursor arxasında qızılı ulduz izi + yumşaq halqa (yalnız siçan/trackpad olan cihazlarda)
export default function CursorFX() {
  const cv = useRef<HTMLCanvasElement>(null), ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia('(pointer:fine)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const c = cv.current!, x = c.getContext('2d')!, dpr = Math.min(2, devicePixelRatio);
    const size = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }; size(); addEventListener('resize', size);
    type P = { x: number; y: number; vx: number; vy: number; l: number; s: number; h: number };
    const ps: P[] = []; let mx = -100, my = -100, rx = -100, ry = -100, lx = 0, ly = 0, raf = 0;
    const mv = (e: PointerEvent) => {
      mx = e.clientX; my = e.clientY; const d = Math.hypot(mx - lx, my - ly); lx = mx; ly = my;
      for (let i = 0; i < Math.min(4, 1 + d / 14); i++) ps.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 1.2, vy: Math.random() * 0.8 + 0.2, l: 1, s: 2 + Math.random() * 4, h: 38 + Math.random() * 20 });
    };
    addEventListener('pointermove', mv);
    const star = (px: number, py: number, r: number) => { x.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.3 : r, a = i * Math.PI / 4; x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } x.closePath(); x.fill(); };
    const loop = () => {
      x.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = ps.length - 1; i >= 0; i--) { const p = ps[i]; p.l -= 0.022; if (p.l <= 0) { ps.splice(i, 1); continue; } p.x += p.vx; p.y += p.vy; p.vy += 0.03;
        x.fillStyle = `hsla(${p.h},100%,72%,${p.l})`; x.shadowColor = `hsl(${p.h},100%,60%)`; x.shadowBlur = 10; star(p.x, p.y, p.s * p.l + 0.5); }
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18; if (ring.current) ring.current.style.transform = `translate(${rx}px,${ry}px)`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('resize', size); };
  }, []);
  return <><canvas ref={cv} className="fx" /><div ref={ring} className="ring" /></>;
}
