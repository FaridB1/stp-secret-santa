import { useEffect, useRef, useState } from 'react';

// Giriş qapısı: sayt yüklənəndə açılır; "Daxil ol" kliki musiqini də təhlükəsiz başladır (brauzer avto-səsə icazə vermir).
export default function Gate({ onEnter }: { onEnter: () => void }) {
  const [p, setP] = useState(0), [leave, setLeave] = useState(false), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let raf = 0; const t0 = performance.now(); let fontsOk = false;
    document.fonts.ready.then(() => { fontsOk = true; });
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / 1800); setP(fontsOk || k < 0.9 ? k : 0.9); if (k < 1 || !fontsOk) raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, []);
  const ready = p >= 1;
  const go = () => { setLeave(true); onEnter(); };
  const move = (e: React.PointerEvent) => { const b = btn.current!, r = b.getBoundingClientRect(); b.style.setProperty('--tx', (e.clientX - r.left - r.width / 2) * 0.25 + 'px'); b.style.setProperty('--ty', (e.clientY - r.top - r.height / 2) * 0.35 + 'px'); };
  return (
    <div className={'gate' + (leave ? ' leave' : '')}>
      <div className="gate-in">
        <span className="kicker">STP · SECRET SANTA 2026</span>
        <h2 className="gate-title"><span className="tan">Sehrli</span> <span className="cream">anlar</span><br /><span className="cream">başlayır.</span></h2>
        <div className={'bar' + (ready ? ' done' : '')}><i style={{ transform: `scaleX(${p})` }} /></div>
        <button ref={btn} className={'gold enter' + (ready ? ' show' : '')} disabled={!ready} onClick={go} onPointerMove={move} onPointerLeave={() => { btn.current?.style.setProperty('--tx', '0px'); btn.current?.style.setProperty('--ty', '0px'); }}>
          Daxil ol ✨
        </button>
        <span className="hint">🔊 Musiqi ilə daha gözəldir</span>
      </div>
    </div>
  );
}
