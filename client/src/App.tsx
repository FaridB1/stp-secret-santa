import { useEffect, useState } from 'react';
import Scene from './Scene';
import Admin from './Admin';
import Participant from './Participant';
import Banner from './Banner';
import Music from './Music';
import Gate from './Gate';
import CursorFX from './CursorFX';
import type { SceneState } from './types';

export default function App() {
  const [isAdmin, setIsAdmin] = useState(location.hash === '#admin'), [entered, setEntered] = useState(location.hash === '#admin');
  const [sc, setSc] = useState<SceneState>({ mode: 'idle', name: '' });
  useEffect(() => { const f = () => setIsAdmin(location.hash === '#admin'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // Kartda işıq izi və 3D əyilmə
  useEffect(() => {
    const mv = (e: PointerEvent) => {
      const el = document.querySelector<HTMLElement>('.glass'); if (!el) return;
      const r = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px');
      const nx = (e.clientX / innerWidth - 0.5) * 2, ny = (e.clientY / innerHeight - 0.5) * 2;
      el.style.setProperty('--ry', (nx * 5).toFixed(2) + 'deg'); el.style.setProperty('--rx', (-ny * 4).toFixed(2) + 'deg');
    };
    addEventListener('pointermove', mv); return () => removeEventListener('pointermove', mv);
  }, []);
  return (
    <div className={'app' + (entered ? ' in' : '') + (isAdmin ? ' isadmin' : '')}>
      <Scene entered={entered} state={sc} calm={isAdmin} />
      <CursorFX />
      <img className="logo" src="/logo.png" alt="STP" />
      <Banner entered={entered} />
      <main>{isAdmin ? <Admin /> : <Participant onScene={setSc} />}</main>
      <Music />
      {!entered && !isAdmin && <Gate onEnter={() => setEntered(true)} />}
    </div>
  );
}
