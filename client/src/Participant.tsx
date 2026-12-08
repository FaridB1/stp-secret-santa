import { useCallback, useEffect, useRef, useState } from 'react';
import EventInfo, { type PubEvent } from './EventInfo';
import { P } from './api';
import type { SceneState } from './types';
type Me = { me: { name: string; surname: string; email: string; status: string };
  event: PubEvent };
type Res = { ready: boolean; participating?: boolean; receiver?: { name: string; surname: string } };
const mask = (s: string) => s.split(' ').map(w => w[0] + '*'.repeat(Math.max(w.length - 1, 3))).join(' ');

export default function Participant({ onScene }: { onScene: (s: SceneState) => void }) {
  const [logged, setLogged] = useState(!!P.token), [d, setD] = useState<Me | null>(null), [res, setRes] = useState<Res | null>(null);
  const [email, setEmail] = useState(''), [otp, setOtp] = useState(''), [sent, setSent] = useState(false), [err, setErr] = useState(''), [note, setNote] = useState('');
  const [show, setShow] = useState(false), [shown, setShown] = useState(false);
  const [pub, setPub] = useState<PubEvent | null>(null), [busy, setBusy] = useState(false), [cool, setCool] = useState(0), otpRef = useRef<HTMLInputElement>(null);
  const go = async (fn: () => Promise<void>) => { if (busy) return; setBusy(true); try { setErr(''); setNote(''); await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  useEffect(() => { fetch('/api/event').then(r => r.json()).then(j => setPub(j.event)).catch(() => { /* məlumat vacib deyil */ }); }, []);
  useEffect(() => { if (cool <= 0) return; const t = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(t); }, [cool]);
  const logout = () => { P.set(''); setLogged(false); setD(null); setRes(null); setShow(false); setSent(false); setOtp(''); setCool(0); };
  const load = useCallback(() => go(async () => {
    let x: Me; try { x = await P.call<Me>('/me'); } catch (e) { if ((e as Error).message.includes('Giriş')) return logout(); throw e; }
    setD(x);
    if (['drawn', 'closed'].includes(x.event.status) && x.me.status === 'confirmed') {
      setRes(await P.call<Res>('/me/result'));
    }
  }), []);
  useEffect(() => { if (logged) load(); }, [logged, load]);
  useEffect(() => { if (!show) { setShown(false); return; } const t = setTimeout(() => setShown(true), 3400); return () => clearTimeout(t); }, [show]);
  useEffect(() => {
    const r = res?.receiver; onScene(r && d && ['drawn', 'closed'].includes(d.event.status) ? { mode: show ? 'reveal' : 'gift', name: show ? `${r.name} ${r.surname}` : '' } : { mode: 'idle', name: '' });
  }, [show, res, d, onScene]);

  const request = () => go(async () => {
    const r = await P.call<{ dev?: string }>('/auth/request', 'POST', { email: email.trim().toLowerCase() }); setSent(true); setCool(60); setOtp('');
    setNote(r.dev ? `DEV kod: ${r.dev}` : ''); setTimeout(() => otpRef.current?.focus(), 80);
  });
  const verify = (code = otp) => go(async () => { const r = await P.call<{ token: string }>('/auth/verify', 'POST', { email: email.trim().toLowerCase(), otp: code }); P.set(r.token); setLogged(true); });
  useEffect(() => { if (otp.length === 6 && sent && !busy) verify(otp); /* 6 rəqəm yazılan kimi avtomatik daxil olur */ }, [otp]); // eslint-disable-line react-hooks/exhaustive-deps

  const ev = d?.event, st = d?.me.status;
  const step = !logged ? 1 : !d ? 0 : ['drawn', 'closed'].includes(ev!.status) ? 4 : 3; // 1 giriş · 3 püşk gözlənilir · 4 nəticə (təsdiq mərhələsi yoxdur)
  const labels: Record<number, string> = { 1: '1/3 · Giriş', 3: '2/3 · Püşkatma gözlənilir', 4: '3/3 · Nəticə' }, idx = step === 1 ? 1 : step === 3 ? 2 : 3;

  return (
    <div className={'glass' + (step === 4 ? ' s4' : '')}>
      {step > 0 && <div className="stepper">{[1, 2, 3].map(i => <i key={i} className={i <= idx ? 'on' : ''} />)}<span>{labels[step]}</span></div>}
      {step === 1 && <>
        <h2>Daxil ol</h2>
        <p className="dim">{sent ? <>Kod <b>{email.trim()}</b> ünvanına göndərildi. Gələn qutunu və <b>spam</b> qovluğunu yoxla.</> : 'İş e-poçtunu yaz, sənə 6 rəqəmli giriş kodu göndərək. Parol lazım deyil.'}</p>
        {!sent && <EventInfo ev={pub} />}
        {!sent ? <form onSubmit={e => { e.preventDefault(); email.includes('@') && request(); }}>
          <input type="email" className="mail" name="email" autoComplete="email" inputMode="email" enterKeyHint="send" autoCapitalize="none" spellCheck={false} autoFocus
            placeholder="name@stp.az" aria-label="E-poçt" value={email} onChange={e => setEmail(e.target.value)} />
          <button type="submit" disabled={!email.includes('@') || busy}>{busy ? 'Göndərilir...' : 'Kod göndər'}</button>
        </form> : <form onSubmit={e => { e.preventDefault(); otp.length === 6 && verify(); }}>
          <input ref={otpRef} name="otp" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]*" enterKeyHint="go" maxLength={6} autoFocus
            placeholder="• • • • • •" aria-label="6 rəqəmli kod" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          <button type="submit" disabled={otp.length < 6 || busy}>{busy ? 'Yoxlanılır...' : 'Daxil ol'}</button>
          <div className="row helper">
            <button type="button" className="link" disabled={cool > 0 || busy} onClick={request}>{cool > 0 ? `Kodu yenidən göndər (${cool}s)` : 'Kodu yenidən göndər'}</button>
            <button type="button" className="link" onClick={() => { setSent(false); setOtp(''); setErr(''); setNote(''); }}>E-poçtu dəyiş</button>
          </div>
        </form>}
      </>}
      {d && <>
        {step > 1 && <p>Salam, <b>{d.me.name} {d.me.surname}</b> 👋 <button className="link" onClick={logout}>çıxış</button></p>}
        {step > 1 && step < 4 && <EventInfo ev={ev!} />}
        {step === 4 && ev!.drawAt && <div className="chips"><span>🎄 {ev!.name}</span><span>💰 {ev!.budget || '—'}</span></div>}
        {step === 3 && <>
          <h2>Sən oyundasan! 🎉</h2><p className="dim">Siyahıdasan ✅ Püşkatma bitən kimi hədiyyə alacağın şəxs burada görünəcək. Bu səhifəyə həmin vaxt eyni e-poçtla daxil olub nəticəni aça bilərsən.</p></>}
        {step === 4 && (res?.participating === false ? <p className="dim">Bu tədbirdə siyahıda yoxsan. Adminə yaz.</p> : res?.receiver && <>
          <h2>Sənin Secret Santa hədiyyən!</h2><p className="dim">Hədiyyə alacağın şəxs</p>
          <div className={'name' + (shown ? ' pop' : ' masked')}>{shown ? `${res.receiver.name} ${res.receiver.surname}` : show ? '✨ ✨ ✨' : mask(`${res.receiver.name} ${res.receiver.surname}`)}</div>
          {!show ? <button className="gold pulse" onClick={() => setShow(true)}>🎁 Sizə kimin düşdüyünü öyrənin</button> : !shown ? <p className="dim">Sehr baş verir...</p> : <>
            <p className="dim">Nəticə yalnız öz hesabında görünür. 🤫</p>
          </>}</>)}
      </>}
      {note && <p className="msg">{note}</p>}{err && <p className="err">{err}</p>}
    </div>
  );
}
