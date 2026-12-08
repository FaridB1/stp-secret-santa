import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as XLSX from 'xlsx';
import { A } from './api';
import { fmtBaku, toLocalInput } from './dates';
const GiftGlobe = lazy(() => import('./GiftGlobe'));

// Rəqəm sürətlə sayıb dayanır
function Num({ v }: { v: number }) {
  const [n, setN] = useState(0), from = useRef(0);
  useEffect(() => { const s = from.current, t0 = performance.now(); let raf = 0; const tick = (t: number) => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); setN(Math.round(s + (v - s) * e)); if (k < 1) raf = requestAnimationFrame(tick); else from.current = v; }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [v]);
  return <>{n}</>;
}

type Ev = { name: string; description?: string; budget?: string; deadline?: string; drawAt?: string; status: string };
type Pair = { giver: string; giverEmail: string; receiver: string; receiverEmail: string };
type Pt = { _id: string; name: string; surname: string; email: string; employeeId: string; status: string };
type Info = { event: Ev | null; stats?: Record<string, number>; audit?: { action: string; createdAt: string; meta?: object }[] };
type Tab = 'home' | 'people' | 'event' | 'pairs' | 'log';

const ST: Record<string, string> = { draft: 'Qaralama', open: 'Aktiv', drawing: 'Püşk gedir', drawn: 'Püşk atılıb', closed: 'Bağlı', archived: 'Arxiv' };
const FLOW = [['draft', 'Qaralama'], ['open', 'Aktiv'], ['drawn', 'Püşkatma'], ['closed', 'Bağlı'], ['archived', 'Arxiv']];
const LOG: Record<string, string> = { create: 'Tədbir yaradıldı', update: 'Tədbir yeniləndi', open: 'Qeydiyyat açıldı', draw: 'Püşk atıldı', drawn: 'Püşk atıldı', closed: 'Tədbir bağlandı', archived: 'Arxivləşdirildi', view_pairs: 'Cütlük siyahısına baxıldı', import: 'İştirakçılar əlavə edildi', add: 'İştirakçı əlavə edildi', remove: 'İştirakçı silindi', delete: 'İştirakçı silindi' };
const PILL: Record<string, string> = { pending: 'Gözləyir', confirmed: 'Siyahıda', declined: 'İmtina' };
const pick = (r: Record<string, unknown>, exact: string[], part: string[] = []) => {
  const k = Object.keys(r).find(k => exact.includes(k.toLowerCase().trim()) || part.some(p => k.toLowerCase().includes(p)));
  return k ? String(r[k]).trim() : '';
};
const ini = (p: { name: string; surname: string }) => ((p.name[0] || '') + (p.surname[0] || '')).toUpperCase();

const IC: Record<string, ReactNode> = {
  home: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14.2c2.6.2 4.5 2.1 4.5 5" /></>,
  event: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
  pairs: <><rect x="3" y="8" width="18" height="12" rx="2" /><path d="M12 8v12M3 12h18M12 8c-1-4-6-4-5 0M12 8c1-4 6-4 5 0" /></>,
  log: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>, upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />, download: <path d="M12 4v12M7 11l5 5 5-5M4 20h16" />,
  plus: <path d="M12 5v14M5 12h14" />, trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />, logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>, mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 8 8 6 8-6" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>, check: <path d="m5 12.5 4.5 4.5L19 7.5" />, arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
};
const I = ({ n }: { n: string }) => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{IC[n]}</svg>;

export default function Admin() {
  const [logged, setLogged] = useState(!!A.token), [pw, setPw] = useState(''), [info, setInfo] = useState<Info>({ event: null });
  const [list, setList] = useState<Pt[]>([]), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [to, setTo] = useState(''), [pairs, setPairs] = useState<Pair[] | null>(null), [pq, setPq] = useState(''), [q, setQ] = useState(''), [flt, setFlt] = useState('all');
  const [tab, setTab] = useState<Tab>('home'), [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: 'STP Secret Santa 2026', description: '', budget: '30 AZN', deadline: '', drawAt: '' });
  const [m, setM] = useState({ name: '', surname: '', email: '', employeeId: '' });

  const go = async (fn: () => Promise<unknown>, ok = '') => { setBusy(true); try { setErr(''); setMsg(''); await fn(); if (ok) setMsg(ok); await load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const load = useCallback(async () => {
    try {
      const i = await A.call<Info>('/admin/event'); setInfo(i); setList(await A.call<Pt[]>('/admin/participants'));
      if (i.event) setF({ name: i.event.name, description: i.event.description || '', budget: i.event.budget || '', deadline: toLocalInput(i.event.deadline), drawAt: toLocalInput(i.event.drawAt) });
    } catch (e) { if ((e as Error).message.includes('Giriş')) { A.set(''); setLogged(false); } }
  }, []);
  useEffect(() => { if (logged) load(); }, [logged, load]);
  useEffect(() => { const mv = (e: PointerEvent) => { const el = (e.target as HTMLElement).closest<HTMLElement>('.card, .kpi'); if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty('--px', e.clientX - r.left + 'px'); el.style.setProperty('--py', e.clientY - r.top + 'px'); }; addEventListener('pointermove', mv); return () => removeEventListener('pointermove', mv); }, []);
  useEffect(() => { if (!msg && !err) return; const t = setTimeout(() => { setMsg(''); setErr(''); }, 9000); return () => clearTimeout(t); }, [msg, err]);

  const ev = info.event, s = info.stats || { pending: 0, confirmed: 0, declined: 0 };
  const body = { ...f, deadline: f.deadline ? new Date(f.deadline).toISOString() : undefined, drawAt: f.drawAt ? new Date(f.drawAt).toISOString() : undefined };
  const editable = !!ev && ['draft', 'open'].includes(ev.status), drawn = !!ev && ['drawn', 'closed'].includes(ev.status);
  const shown = useMemo(() => list.filter(p => (flt === 'all' || p.status === flt) && `${p.name} ${p.surname} ${p.email} ${p.employeeId}`.toLowerCase().includes(q.toLowerCase())), [list, flt, q]);
  const inPlay = list.length - (s.declined || 0);

  const login = () => go(async () => { A.set((await A.call<{ token: string }>('/admin/login', 'POST', { password: pw })).token); setLogged(true); });
  const setStatus = (label: string, status: string) => confirm(label + '?') && go(() => A.call('/admin/event/status', 'POST', { status }), label + ' ✓');
  const draw = () => confirm(`Püşk atılsın? ${inPlay} nəfər iştirak edəcək. Bu əməliyyat geri alınmır!`) && go(async () => { const r = await A.call<{ count: number }>('/admin/draw', 'POST', {}); setMsg(`${r.count} nəfər üçün püşk atıldı`); setTab('pairs'); });
  const onFile = (file?: File) => file && go(async () => {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    if (!rows.length) throw new Error('Excel faylı boşdur (1-ci sətirdə başlıqlar olmalıdır)');
    const l = rows.map(r => ({ name: pick(r, ['ad', 'name', 'first name', 'firstname']), surname: pick(r, ['soyad', 'surname', 'last name', 'lastname']), email: pick(r, [], ['mail', 'e-po']), employeeId: pick(r, ['id', 'employee id'], ['tabel']) }));
    const r = await A.call<{ added: number; skipped: number; errors: { row: number; email: string; reason: string }[] }>('/admin/participants', 'POST', { list: l });
    setMsg(`${r.added} nəfər əlavə edildi` + (r.skipped ? `, ${r.skipped} keçildi:\n` + r.errors.map(e => `Sətir ${e.row} (${e.email || 'boş'}): ${e.reason}`).join('\n') : ''));
  });
  const exportPairs = () => { if (!pairs) return; const ws = XLSX.utils.json_to_sheet(pairs.map(p => ({ 'Hədiyyə verən': p.giver, 'E-poçt (verən)': p.giverEmail, 'Hədiyyə alan': p.receiver, 'E-poçt (alan)': p.receiverEmail }))), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Püşk'); XLSX.writeFile(wb, 'secret-santa-puskatma.xlsx'); };

  if (!logged) return (
    <form className="adm-login" onSubmit={e => { e.preventDefault(); pw && login(); }}>
      <div className="lock"><I n="lock" /></div><h2>Admin giriş</h2><p className="dim">Panelə daxil olmaq üçün admin parolunu yaz.</p>
      <input type="password" name="password" autoComplete="current-password" autoFocus placeholder="Parol" value={pw} onChange={e => setPw(e.target.value)} />
      <button type="submit" disabled={!pw || busy}>{busy ? 'Yoxlanılır...' : 'Daxil ol'}</button>{err && <p className="err">{err}</p>}
    </form>);

  const nav: [Tab, string, string?][] = [['home', 'Ümumi baxış'], ['people', 'İştirakçılar', String(list.length)], ['event', 'Tədbir'], ['pairs', 'Püşkatma nəticələri'], ['log', 'Tarixçə']];
  const stepIdx = ev ? Math.max(0, FLOW.findIndex(x => x[0] === (ev.status === 'drawing' ? 'drawn' : ev.status))) : -1;
  const next = !ev ? null : ev.status === 'draft' ? { t: 'Tədbiri aktivləşdir', d: 'İştirakçılar e-poçtla daxil olub püşkatma tarixini görə biləcək.', run: () => setStatus('Tədbiri aktivləşdir', 'open') }
    : ev.status === 'open' ? { t: 'Püşkatmanı başlat', d: inPlay < 3 ? 'Püşk üçün ən azı 3 iştirakçı lazımdır.' : `${inPlay} iştirakçı arasında püşk atılacaq. Geri alınmır.`, run: draw, off: inPlay < 3, gold: true }
    : ev.status === 'drawn' ? { t: 'Tədbiri bağla', d: 'Hədiyyələr verildikdən sonra tədbiri bağlayın.', run: () => setStatus('Tədbiri bağla', 'closed') }
    : ev.status === 'closed' ? { t: 'Arxivləşdir', d: 'Yeni tədbir yaratmaq üçün cari tədbiri arxivləşdirin.', run: () => setStatus('Arxivləşdir', 'archived') } : null;

  return (
    <div className="adm">
      <aside>
        <div className="brand"><img src="/logo.png" alt="STP" /><span>Secret Santa<small>Admin panel</small></span></div>
        <nav>{nav.map(([k, l, c]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><I n={k} /><span>{l}</span>{c && <em>{c}</em>}</button>)}</nav>
        <button className="out" onClick={() => { A.set(''); setLogged(false); }}><I n="logout" /><span>Çıxış</span></button>
      </aside>
      <section>
        <header><div><h1>{nav.find(n => n[0] === tab)![1]}</h1><p>{ev ? ev.name : 'Hələ tədbir yaradılmayıb'}</p></div>{ev && <span className={'st ' + ev.status}>{ST[ev.status]}</span>}</header>

        {tab === 'home' && <div className="pane">
          {!ev ? <div className="card empty"><h3>Başlayaq</h3><p className="dim">Əvvəlcə tədbir yaradın: ad, büdcə və tarixləri daxil edin.</p><button className="gold" onClick={() => setTab('event')}>Tədbir yarat <I n="arrow" /></button></div> : <>
            <div className="globe card">
              <div className="gtxt"><span className="lbl">Hədiyyə şəbəkəsi</span><h3>{pairs ? 'Hər işıq bir hədiyyədir' : `${list.length} nəfər, bir sehr`}</h3>
                <p className="dim">{pairs ? 'Nöqtələr arasında axan işıq kimin kimə hədiyyə verdiyini göstərir. Nöqtəyə toxun.' : 'Nöqtələr iştirakçılardır. Püşkdən sonra aralarında hədiyyə yolları yanacaq.'}</p>
                <div className="legend"><span><i style={{ background: '#7ef0b0' }} />İştirakçı</span></div>
                {drawn && !pairs && <button className="ghost" onClick={() => setTab('pairs')}><I n="eye" />Yolları göstər</button>}</div>
              <div className="gcv">{list.length > 0 ? <Suspense fallback={null}><GiftGlobe people={list} pairs={pairs} /></Suspense> : <p className="dim">İştirakçı əlavə edin</p>}</div>
            </div>
            <ol className="flow">{FLOW.map(([k, l], i) => <li key={k} className={i < stepIdx ? 'done' : i === stepIdx ? 'now' : ''}><i>{i < stepIdx ? <I n="check" /> : i + 1}</i><span>{l}</span></li>)}</ol>
            <div className="kpis">{([['İştirakçı', list.length, ''], ['Püşkdə iştirak edir', inPlay, 'ok']] as const).map(([k, v, c]) => <div key={k} className={'kpi ' + c}><span>{k}</span><b><Num v={v} /></b></div>)}</div>
            <div className="two">
              {next && <div className="card next"><span className="lbl">Növbəti addım</span><h3>{next.t}</h3><p className="dim">{next.d}</p><button className={next.gold ? 'gold' : ''} disabled={busy || !!next.off} onClick={next.run}>{next.t}</button></div>}
              <div className="card"><span className="lbl">Əsas tarixlər</span><dl><dt>Püşkatma</dt><dd>{ev.drawAt ? fmtBaku(ev.drawAt) : <em>təyin olunmayıb</em>}</dd><dt>Qoşulma son tarixi</dt><dd>{ev.deadline ? fmtBaku(ev.deadline) : <em>təyin olunmayıb</em>}</dd><dt>Büdcə</dt><dd>{ev.budget || '—'}</dd></dl></div>
            </div></>}
        </div>}

        {tab === 'people' && <div className="pane">
          {!ev ? <div className="card empty"><p className="dim">Əvvəlcə tədbir yaradın.</p></div> : <>
            <div className="toolbar">
              <label className="search"><I n="search" /><input placeholder="Ad, e-poçt və ya ID ilə axtar" value={q} onChange={e => setQ(e.target.value)} /></label>
              {editable && <><label className="btn ghost"><I n="upload" />Excel import<input type="file" accept=".xlsx,.xls,.csv" hidden onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} /></label>
                <button onClick={() => setAdding(!adding)}><I n="plus" />Əlavə et</button></>}
            </div>
            {editable && <p className="hint">Excel sütunları: <b>Ad, Soyad, Email, ID</b> (1-ci sətir başlıqdır).</p>}
            {adding && editable && <form className="card addf" onSubmit={e => { e.preventDefault(); go(async () => { await A.call('/admin/participants', 'POST', { list: [m] }); setM({ name: '', surname: '', email: '', employeeId: '' }); }, 'İştirakçı əlavə edildi'); }}>
              {(['name', 'surname', 'email', 'employeeId'] as const).map(k => <input key={k} required={k !== 'employeeId'} type={k === 'email' ? 'email' : 'text'} placeholder={{ name: 'Ad', surname: 'Soyad', email: 'E-poçt', employeeId: 'ID (könüllü)' }[k]} value={m[k]} onChange={e => setM({ ...m, [k]: e.target.value })} />)}
              <button type="submit" disabled={busy}>Yadda saxla</button></form>}
            <div className="tbl">
              <div className="th"><span>İştirakçı</span><span>E-poçt</span><span>ID</span><span>Status</span><span /></div>
              {shown.map(p => <div className="tr" key={p._id}><span className="who"><i>{ini(p)}</i><b>{p.name} {p.surname}</b></span><span className="mail2">{p.email}</span><span className="id">{p.employeeId || '—'}</span>
                <span><em className={'pill ' + p.status}>{PILL[p.status]}</em></span>
                {editable ? <button className="icon" title="Sil" aria-label="Sil" onClick={() => confirm(`${p.name} ${p.surname} silinsin?`) && go(() => A.call('/admin/participants/' + p._id, 'DELETE'), 'Silindi')}><I n="trash" /></button> : <span />}</div>)}
              {!shown.length && <div className="none">{list.length ? 'Heç nə tapılmadı' : 'Hələ iştirakçı yoxdur. Excel import edin və ya əl ilə əlavə edin.'}</div>}
            </div></>}
        </div>}

        {tab === 'event' && <div className="pane">
          <form className="card form" onSubmit={e => { e.preventDefault(); go(() => A.call('/admin/event', ev ? 'PUT' : 'POST', body), ev ? 'Yeniləndi' : 'Tədbir yaradıldı'); }}>
            <label>Tədbirin adı<input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
            <label>Büdcə<input placeholder="məs. 30 AZN" value={f.budget} onChange={e => setF({ ...f, budget: e.target.value })} /></label>
            <label className="full">Qısa qeyd (giriş səhifəsində və gözləmə ekranında göstərilir)<textarea rows={3} placeholder="məs. Hədiyyə 30 AZN-ə qədər olmalıdır. Hədiyyəni 24 dekabrda ofisdə təqdim edirik 🎁" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
            <label>Qoşulma son tarixi və saatı<input type="datetime-local" value={f.deadline} onChange={e => setF({ ...f, deadline: e.target.value })} /></label>
            <label>Püşkatma tarixi və saatı<input type="datetime-local" value={f.drawAt} onChange={e => setF({ ...f, drawAt: e.target.value })} /><small>İştirakçılara giriş səhifəsində geri sayımla göstərilir. Püşkü özünüz başladırsınız.</small></label>
            <div className="full"><button className={ev ? '' : 'gold'} type="submit" disabled={busy}>{ev ? 'Dəyişiklikləri saxla' : 'Tədbir yarat'}</button></div>
          </form>
          <form className="card form" onSubmit={e => { e.preventDefault(); go(async () => { const r = await A.call<{ real: boolean }>('/admin/test-mail', 'POST', { to }); setMsg(r.real ? 'Test e-poçtu göndərildi. Qutuya və Spam qovluğuna baxın' : 'SMTP qurulmayıb: məktub yalnız server konsoluna yazıldı'); }); }}>
            <label className="full">E-poçt testi<input type="email" required placeholder="test@stp.az" value={to} onChange={e => setTo(e.target.value)} /><small>Giriş kodları bu ayarlarla göndərilir. Məktub spama düşürsə, `MAIL_FROM` və SMTP ayarlarına baxın.</small></label>
            <div className="full"><button className="ghost" type="submit" disabled={busy}><I n="mail" />Test göndər</button></div>
          </form>
        </div>}

        {tab === 'pairs' && <div className="pane">
          {!drawn ? <div className="card empty"><h3>Püşk hələ atılmayıb</h3><p className="dim">Nəticələr püşkatmadan sonra burada görünəcək.</p></div>
            : !pairs ? <div className="card empty"><div className="lock big"><I n="eye" /></div><h3>Nəticələr gizlidir</h3><p className="dim">Kimin kimə düşdüyünü görmək Secret Santa sirrini açır. Hər baxış tarixçəyə yazılır.</p>
              <button className="gold" disabled={busy} onClick={() => confirm('Kimin kimə düşdüyünü görmək istəyirsən?') && go(async () => setPairs(await A.call<Pair[]>('/admin/assignments')))}>Nəticələrə bax</button></div>
              : <>
                <div className="toolbar"><label className="search"><I n="search" /><input placeholder="Axtar" value={pq} onChange={e => setPq(e.target.value)} /></label>
                  <button onClick={exportPairs}><I n="download" />Excel</button><button className="ghost" onClick={() => { setPairs(null); setPq(''); }}>Gizlət</button></div>
                <div className="tbl pairs2"><div className="th"><span>Hədiyyə verən</span><span /><span>Hədiyyə alan</span></div>
                  {pairs.filter(p => (p.giver + p.receiver + p.giverEmail + p.receiverEmail).toLowerCase().includes(pq.toLowerCase())).map((p, i) =>
                    <div className="tr" key={i}><span className="who"><i>{p.giver.split(' ').map(x => x[0]).join('').slice(0, 2)}</i><b>{p.giver}</b></span><span className="arr"><I n="arrow" /></span><span className="who"><i className="g">{p.receiver.split(' ').map(x => x[0]).join('').slice(0, 2)}</i><b>{p.receiver}</b></span></div>)}</div></>}
        </div>}

        {tab === 'log' && <div className="pane">
          <div className="card">{info.audit?.length ? <ul className="tl">{info.audit.map((a, i) => <li key={i}><i /><div><b>{LOG[a.action] || a.action}</b>{a.meta && Object.keys(a.meta).length > 0 && <small>{Object.entries(a.meta).map(([k, v]) => `${k}: ${v}`).join(' · ')}</small>}</div><time>{fmtBaku(a.createdAt)}</time></li>)}</ul> : <p className="dim">Hələ qeyd yoxdur.</p>}</div>
        </div>}
      </section>
      {(msg || err) && <div className={'toast ' + (err ? 'bad' : 'good')} role="status" onClick={() => { setMsg(''); setErr(''); }}>{err || msg}</div>}
    </div>
  );
}
