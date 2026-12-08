import { useEffect, useRef, useState } from 'react';

const KEY = 'stp-music-muted', VOL = 0.45;
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

// Sayt açılanda mahnı avtomatik başlayır. Brauzer avtomatik səsi bloklayırsa, ilk toxunuş/klikdə başlayır.
export default function Music() {
  const a = useRef<HTMLAudioElement>(null), fade = useRef(0);
  const [muted, setMuted] = useState(read), [playing, setPlaying] = useState(false);
  const mutedRef = useRef(muted); mutedRef.current = muted;

  const rampTo = (v: number) => {
    const el = a.current; if (!el) return; cancelAnimationFrame(fade.current);
    const step = () => { el.volume += (v - el.volume) * 0.08; if (Math.abs(el.volume - v) > 0.01) fade.current = requestAnimationFrame(step); else el.volume = v; };
    step();
  };
  const start = () => {
    const el = a.current; if (!el || mutedRef.current || !el.paused) return;
    el.volume = 0; el.play().then(() => { setPlaying(true); rampTo(VOL); detach(); }).catch(() => {});
  };
  const evs = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
  const detach = () => evs.forEach(e => removeEventListener(e, start));

  useEffect(() => {
    start(); evs.forEach(e => addEventListener(e, start, { passive: true }));
    const vis = () => { const el = a.current; if (!el) return; if (document.hidden) el.pause(); else if (!mutedRef.current) start(); };
    document.addEventListener('visibilitychange', vis);
    return () => { detach(); document.removeEventListener('visibilitychange', vis); cancelAnimationFrame(fade.current); };
  }, []);

  const toggle = () => {
    const el = a.current!, m = !muted; setMuted(m);
    try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ }
    if (m) { rampTo(0); setTimeout(() => el.pause(), 400); setPlaying(false); }
    else { mutedRef.current = false; start(); }
  };

  return (
    <>
      <audio ref={a} src="/newyear.mp3" loop preload="auto" />
      <button className={'music' + (playing ? ' on' : '')} onClick={toggle} aria-label={muted ? 'Musiqini aç' : 'Musiqini söndür'} title={muted ? 'Musiqini aç' : 'Musiqini söndür'}>
        {muted || !playing ? '🔇' : '🎵'}
      </button>
    </>
  );
}
