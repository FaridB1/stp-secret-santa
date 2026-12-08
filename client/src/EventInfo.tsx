import { useEffect, useState } from 'react';
import { fmtBaku } from './dates';

export type PubEvent = { name: string; description?: string; budget?: string; deadline?: string; drawAt?: string; status: string };

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = new Date(to).getTime() - now;
  if (ms <= 0) return <p className="soon">Püşkatma anı gəlib — tezliklə! ✨</p>;
  const s = Math.floor(ms / 1000), v = [[Math.floor(s / 86400), 'gün'], [Math.floor(s / 3600) % 24, 'saat'], [Math.floor(s / 60) % 60, 'dəq'], [s % 60, 'san']] as const;
  return <div className="cd" role="timer" aria-label="Püşkatmaya qalan vaxt">{v.map(([n, l]) => <div key={l}><b>{String(n).padStart(2, '0')}</b><span>{l}</span></div>)}</div>;
}

// Tarixlər, saat, büdcə və geri sayım — giriş səhifəsində və panelin hər addımında görünür
export default function EventInfo({ ev }: { ev: PubEvent | null }) {
  if (!ev) return null;
  const done = ['drawn', 'closed'].includes(ev.status);
  return (
    <div className="info">
      {ev.drawAt && <div className="draw">
        <span className="lbl">🎲 Püşkatma</span>
        <b>{fmtBaku(ev.drawAt)}</b><small>Bakı vaxtı</small>
        {done ? <p className="soon">Püşkatma keçirilib ✅</p> : <Countdown to={ev.drawAt} />}
      </div>}
      <ul>
        {ev.deadline && <li><span>📅 Qoşulma son tarixi</span><b>{fmtBaku(ev.deadline)}</b></li>}
        {ev.budget && <li><span>💰 Hədiyyə büdcəsi</span><b>{ev.budget}</b></li>}
      </ul>
      {ev.description && <p className="desc">{ev.description}</p>}
      {!ev.drawAt && <p className="dim">Püşkatma tarixi tezliklə elan olunacaq.</p>}
    </div>
  );
}
