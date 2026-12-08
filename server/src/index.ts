import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import mongoose, { Schema } from 'mongoose';
import cors from 'cors';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import rateLimit from 'express-rate-limit';

const env = process.env;
const JWT_SECRET = env.JWT_SECRET || 'dev-secret';
if (env.NODE_ENV === 'production' && (!env.JWT_SECRET || !env.ADMIN_PASSWORD || env.DEV_SHOW_OTP === 'true')) { console.error('❌ Canlıda JWT_SECRET və ADMIN_PASSWORD mütləq verilməli, DEV_SHOW_OTP isə false olmalıdır'); process.exit(1); }
const domains = (env.ALLOWED_DOMAINS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const ref = (m: string) => ({ type: Schema.Types.ObjectId, ref: m });

// ---------- Modellər ----------
const Event = mongoose.model('Event', new Schema({
  name: { type: String, required: true }, description: String, budget: String, deadline: Date, drawAt: Date,
  status: { type: String, enum: ['draft', 'open', 'drawing', 'drawn', 'closed', 'archived'], default: 'draft' },
  drawnAt: Date, stats: { count: Number, attempts: Number },
}, { timestamps: true }));

const Participant = mongoose.model('Participant', new Schema({
  eventId: { ...ref('Event'), index: true }, name: String, surname: String, email: String, employeeId: String,
  status: { type: String, enum: ['pending', 'confirmed', 'declined'], default: 'confirmed' }, // admin siyahıya əlavə edirsə, təsdiq mərhələsi yoxdur
  otpHash: String, otpExp: Date, otpTries: Number,
}).index({ eventId: 1, email: 1 }, { unique: true }));

// Təyinatlar ayrı kolleksiyadadır. Admin API-si bu kolleksiyanı heç vaxt oxuyub qaytarmır.
// Unikal indekslər: hər kəs bir dəfə verir, bir dəfə alır. Update/delete endpoint-i YOXDUR (dəyişməzlik).
const Assignment = mongoose.model('Assignment', new Schema({ eventId: ref('Event'), giver: ref('Participant'), receiver: ref('Participant') })
  .index({ eventId: 1, giver: 1 }, { unique: true }).index({ eventId: 1, receiver: 1 }, { unique: true }));
const Audit = mongoose.model('Audit', new Schema({ eventId: ref('Event'), action: String, meta: Object }, { timestamps: true }));

// ---------- Köməkçilər ----------
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const safeEq = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const sign = (role: 'p' | 'a', sub: string) => jwt.sign({ role, sub }, JWT_SECRET, { expiresIn: role === 'p' ? '7d' : '12h' });
const auth = (role: 'p' | 'a') => (req: Request, res: Response, next: NextFunction) => {
  try {
    const d = jwt.verify((req.header('authorization') || '').replace('Bearer ', ''), JWT_SECRET) as { role: string; sub: string };
    if (d.role !== role) throw 0; (req as any).uid = d.sub; next();
  } catch { res.status(401).json({ error: 'Giriş tələb olunur' }); }
};
const h = (fn: (req: Request, res: Response) => Promise<unknown>) => (q: Request, s: Response, n: NextFunction) => fn(q, s).catch(n);
const current = () => Event.findOne({ status: { $ne: 'archived' } }).sort({ createdAt: -1 });
const log = (eventId: unknown, action: string, meta?: object) => Audit.create({ eventId, action, meta });
const smtpPass = (env.SMTP_PASS || '').replace(/\s+/g, ''); // Gmail app password boşluqlarla verilir
const mailer = env.SMTP_USER && smtpPass
  ? nodemailer.createTransport(env.SMTP_HOST
    ? { host: env.SMTP_HOST, port: +(env.SMTP_PORT || 587), secure: env.SMTP_PORT === '465', auth: { user: env.SMTP_USER, pass: smtpPass } }
    : { service: 'gmail', auth: { user: env.SMTP_USER, pass: smtpPass } })
  : null;
const FROM = env.MAIL_FROM || `STP Secret Santa <${env.SMTP_USER}>`;
// Railway pulsuz/Hobby planda SMTP portlarını (25/465/587) bağlayır → HTTP API ilə göndərmə (Brevo və ya Resend) dəstəklənir
const parseFrom = (f: string) => { const m = f.match(/^(.*)<(.+)>\s*$/); return m ? { name: m[1].trim().replace(/^"|"$/g, '') || 'STP Secret Santa', email: m[2].trim() } : { name: 'STP Secret Santa', email: f.trim() }; };
const mailReal = !!(mailer || env.BREVO_API_KEY || env.RESEND_API_KEY);
const sendMail = async (to: string, subject: string, text: string, html?: string) => {
  if (env.BREVO_API_KEY) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: parseFrom(FROM), to: [{ email: to }], subject, textContent: text, htmlContent: html || `<p>${text.replace(/\n/g, '<br>')}</p>` }) });
    if (!r.ok) throw new Error('Brevo: ' + (await r.text()).slice(0, 200)); return;
  }
  if (env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: FROM, to: [to], subject, text, html }) });
    if (!r.ok) throw new Error('Resend: ' + (await r.text()).slice(0, 200)); return;
  }
  if (!mailer) { console.log(`[MAIL → ${to}] ${subject}\n${text}`); return; }
  await mailer.sendMail({ from: FROM, to, subject, text, html });
};

const sendOtp = (to: string, code: string) => sendMail(to, `STP Secret Santa giriş kodu: ${code}`,
  `Giriş kodunuz: ${code}\n10 dəqiqə etibarlıdır. Bu kodu heç kimlə paylaşmayın.`,
  `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;background:#0b1540;color:#fff;border-radius:16px;text-align:center"><h2 style="color:#ffd166">🎁 STP Secret Santa</h2><p>Giriş kodunuz:</p><div style="font-size:36px;letter-spacing:10px;font-weight:bold;background:#fff;color:#2f3a85;padding:14px;border-radius:12px">${code}</div><p style="opacity:.7;font-size:13px">10 dəqiqə etibarlıdır. Bu kodu heç kimlə paylaşmayın.</p></div>`);
if (mailer) mailer.verify().then(() => console.log('✅ SMTP hazırdır, e-poçtlar göndəriləcək'), e => console.error('❌ SMTP xətası:', e.message));
else console.log('ℹ️ SMTP qurulmayıb: kodlar yalnız bu konsola yazılır (.env → SMTP_USER, SMTP_PASS)');

/** crypto.randomInt ilə Fisher-Yates + rədd sınağı (derangement): heç kim özünə və qarşılıqlı cütə düşmür. */
function derange(n: number) {
  for (let attempts = 1; ; attempts++) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.every((v, i) => v !== i && a[v] !== i)) return { perm: a, attempts };
  }
}

const app = express();
app.set('trust proxy', 1); // Railway/Vercel arxasında düzgün IP
app.get('/api/health', (_q, res) => res.json({ ok: true }));
app.use(cors(), express.json({ limit: '2mb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120 }));
const strict = rateLimit({ windowMs: 15 * 60_000, limit: 20, keyGenerator: req => String(req.body?.email || 'admin').trim().toLowerCase(), validate: false, message: { error: 'Çox cəhd edildi. Bir neçə dəqiqə sonra yenidən yoxla.' } });

// ---------- Açıq tədbir məlumatı (giriş olmadan: tarix, saat, büdcə) ----------
app.get('/api/event', h(async (_req, res) => {
  const ev = await current();
  res.json({ event: ev ? { name: ev.name, description: ev.description, budget: ev.budget, deadline: ev.deadline, drawAt: ev.drawAt, status: ev.status } : null });
}));

// ---------- Giriş ----------
app.post('/api/auth/request', strict, h(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), ev = await current();
  const p = ev ? await Participant.findOne({ eventId: ev._id, email }) : null;
  let dev: string | undefined;
  if (p) {
    const code = String(crypto.randomInt(100000, 1000000));
    p.otpHash = sha(code + p.id); p.otpExp = new Date(Date.now() + 10 * 60_000); p.otpTries = 0; await p.save();
    try { await sendOtp(email, code); }
    catch (e) { console.error('❌ Mail göndərilmədi:', (e as Error).message); if (env.DEV_SHOW_OTP !== 'true') return res.status(502).json({ error: 'E-poçt göndərilə bilmədi. Adminə müraciət edin.' }); }
    if (env.DEV_SHOW_OTP === 'true') dev = code;
  }
  res.json({ ok: true, dev }); // e-poçtun siyahıda olub-olmadığı bildirilmir
}));
app.post('/api/auth/verify', strict, h(async (req, res) => {
  const ev = await current(), email = String(req.body.email || '').trim().toLowerCase();
  const p = ev ? await Participant.findOne({ eventId: ev._id, email }) : null;
  if (!p || !p.otpHash || !p.otpExp || p.otpExp < new Date() || (p.otpTries || 0) >= 5) return res.status(401).json({ error: 'Kod yanlışdır və ya vaxtı bitib' });
  if (!safeEq(sha(String(req.body.otp || '') + p.id), p.otpHash)) { p.otpTries = (p.otpTries || 0) + 1; await p.save(); return res.status(401).json({ error: 'Kod yanlışdır' }); }
  p.otpHash = undefined; await p.save(); res.json({ token: sign('p', p.id) });
}));
app.post('/api/admin/login', strict, h(async (req, res) => {
  const pw = env.ADMIN_PASSWORD || '';
  if (!pw || !safeEq(String(req.body.password || ''), pw)) return res.status(401).json({ error: 'Parol yanlışdır' });
  res.json({ token: sign('a', 'admin') });
}));

// ---------- Əməkdaş paneli ----------
const pr = express.Router(); pr.use(auth('p')); app.use('/api/me', pr);
const getMe = async (req: Request) => {
  const p = await Participant.findById((req as any).uid); const ev = p && await Event.findById(p.eventId);
  if (!p || !ev) throw Object.assign(new Error('Giriş tələb olunur'), { status: 401 }); return { p, ev }; // köhnə/silinmiş istifadəçi tokeni → səssiz çıxış
};
pr.get('/', h(async (req, res) => {
  const { p, ev } = await getMe(req);
  res.json({ me: { name: p.name, surname: p.surname, email: p.email, status: p.status },
    event: { name: ev.name, description: ev.description, budget: ev.budget, deadline: ev.deadline, drawAt: ev.drawAt, status: ev.status } });
}));
pr.post('/confirm', h(async (req, res) => {
  const { p, ev } = await getMe(req), s = req.body.status;
  if (ev.status !== 'open' || (ev.deadline && ev.deadline < new Date())) return res.status(409).json({ error: 'Qoşulma müddəti bitib' });
  if (!['confirmed', 'declined'].includes(s)) return res.status(400).json({ error: 'Yanlış status' });
  p.status = s; await p.save(); res.json({ ok: true });
}));
pr.get('/result', h(async (req, res) => {
  const { p, ev } = await getMe(req);
  if (!['drawn', 'closed'].includes(ev.status)) return res.json({ ready: false });
  const a = await Assignment.findOne({ eventId: ev._id, giver: p._id });
  if (!a) return res.json({ ready: true, participating: false });
  const r = await Participant.findById(a.receiver);
  res.json({ ready: true, participating: true, receiver: { name: r!.name, surname: r!.surname } });
}));

// ---------- Admin ----------
const ar = express.Router(); ar.use(auth('a')); app.use('/api/admin', ar);
ar.get('/event', h(async (_q, res) => {
  const ev = await current(); if (!ev) return res.json({ event: null });
  const g = await Participant.aggregate([{ $match: { eventId: ev._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
  const stats: Record<string, number> = { pending: 0, confirmed: 0, declined: 0 }; g.forEach(x => (stats[x._id] = x.n));
  res.json({ event: ev, stats, audit: await Audit.find({ eventId: ev._id }).sort({ createdAt: -1 }).limit(50) });
}));
ar.post('/event', h(async (req, res) => {
  if (await current()) return res.status(409).json({ error: 'Aktiv tədbir var. Əvvəlcə arxivləşdirin.' });
  const { name, description, budget, deadline, drawAt } = req.body;
  if (!name) return res.status(400).json({ error: 'Ad tələb olunur' });
  const ev = await Event.create({ name, description, budget, deadline, drawAt, status: 'open' }); await log(ev._id, 'create'); res.json(ev);
}));
ar.put('/event', h(async (req, res) => {
  const ev = await current(); if (!ev) return res.status(404).json({ error: 'Tədbir yoxdur' });
  const { name, description, budget, deadline, drawAt } = req.body; Object.assign(ev, { name, description, budget, deadline, drawAt });
  await ev.save(); await log(ev._id, 'update'); res.json(ev);
}));
const PREV: Record<string, string> = { open: 'draft', closed: 'drawn', archived: 'closed' };
ar.post('/event/status', h(async (req, res) => {
  const to = String(req.body.status), ev = await current();
  if (!ev || !PREV[to] || ev.status !== PREV[to]) return res.status(409).json({ error: 'Bu keçid mümkün deyil' });
  ev.status = to as any; await ev.save(); await log(ev._id, to); res.json({ ok: true });
}));
ar.get('/participants', h(async (_q, res) => {
  const ev = await current();
  res.json(ev ? await Participant.find({ eventId: ev._id }).sort({ surname: 1 }).select('-otpHash -otpExp -otpTries') : []);
}));
ar.post('/participants', h(async (req, res) => {
  const ev = await current();
  if (!ev || !['draft', 'open'].includes(ev.status)) return res.status(409).json({ error: 'Bu mərhələdə iştirakçı əlavə etmək olmaz' });
  const seen = new Set<string>(); const errors: { row: number; email: string; reason: string }[] = []; const ops: any[] = [];
  (req.body.list || []).forEach((r: any, i: number) => {
    const email = String(r.email || '').trim().toLowerCase(), dom = email.split('@')[1];
    const bad = !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? 'e-poçt yanlışdır' : !String(r.name || '').trim() ? 'ad boşdur' : seen.has(email) ? 'təkrar e-poçt'
      : domains.length && !domains.includes(dom) ? `domen icazəli deyil (${dom}), server/.env → ALLOWED_DOMAINS` : '';
    if (bad) return void errors.push({ row: i + 2, email, reason: bad });
    seen.add(email);
    ops.push({ updateOne: { filter: { eventId: ev._id, email }, update: { $set: { name: String(r.name).trim(), surname: String(r.surname || '').trim(), employeeId: String(r.employeeId || '') }, $setOnInsert: { status: 'confirmed' } }, upsert: true } });
  });
  if (ops.length) await Participant.bulkWrite(ops);
  const skipped = errors.length;
  await log(ev._id, 'import', { added: ops.length, skipped }); res.json({ added: ops.length, skipped, errors: errors.slice(0, 20) });
}));
ar.delete('/participants/:id', h(async (req, res) => {
  const ev = await current();
  if (!ev || !['draft', 'open'].includes(ev.status)) return res.status(409).json({ error: 'Püşkdən sonra silmək olmaz' });
  await Participant.deleteOne({ _id: req.params.id, eventId: ev._id }); await log(ev._id, 'remove'); res.json({ ok: true });
}));
ar.post('/test-mail', h(async (req, res) => {
  try { await sendMail(String(req.body.to || '').trim(), 'STP Secret Santa test', 'Test e-poçtu uğurla çatdı ✅'); res.json({ ok: true, real: mailReal }); }
  catch (e) { res.status(502).json({ error: 'SMTP xətası: ' + (e as Error).message }); }
}));
// Püşk bitəndən sonra admin kimin kimə düşdüyünü görə bilər (hər baxış tarixçəyə yazılır)
ar.get('/assignments', h(async (_q, res) => {
  const ev = await current();
  if (!ev || !['drawn', 'closed'].includes(ev.status)) return res.status(409).json({ error: 'Püşk hələ atılmayıb' });
  const ps = await Participant.find({ eventId: ev._id }).select('name surname email employeeId'), by = new Map(ps.map(p => [String(p._id), p]));
  const rows = (await Assignment.find({ eventId: ev._id })).map(a => { const g = by.get(String(a.giver)), r = by.get(String(a.receiver));
    return g && r ? { giver: `${g.name} ${g.surname}`, giverEmail: g.email, receiver: `${r.name} ${r.surname}`, receiverEmail: r.email } : null; })
    .filter(Boolean).sort((a, b) => a!.giver.localeCompare(b!.giver, 'az'));
  await log(ev._id, 'view_pairs', { count: rows.length }); res.json(rows);
}));
// Püşkatma: yalnız bir dəfə, atomik status keçidi (open→drawing). Reset endpoint-i yoxdur.
ar.post('/draw', h(async (_q, res) => {
  const cur = await current(); if (!cur) return res.status(404).json({ error: 'Tədbir yoxdur' });
  const ev = await Event.findOneAndUpdate({ _id: cur._id, status: 'open' }, { status: 'drawing' });
  if (!ev) return res.status(409).json({ error: 'Püşk atıla bilməz (tədbir açıq deyil və ya artıq atılıb)' });
  try {
    const ps = await Participant.find({ eventId: ev._id, status: { $ne: 'declined' } }).sort({ _id: 1 }).select('_id');
    if (ps.length < 3) throw new Error('Ən azı 3 iştirakçı lazımdır');
    const { perm, attempts } = derange(ps.length);
    await Assignment.insertMany(ps.map((p, i) => ({ eventId: ev._id, giver: p._id, receiver: ps[perm[i]]._id })));
    await Event.updateOne({ _id: ev._id }, { status: 'drawn', drawnAt: new Date(), stats: { count: ps.length, attempts } });
    await log(ev._id, 'draw', { count: ps.length, attempts }); res.json({ ok: true, count: ps.length, attempts });
  } catch (e) {
    await Assignment.deleteMany({ eventId: ev._id }); await Event.updateOne({ _id: ev._id }, { status: 'open' });
    res.status(400).json({ error: (e as Error).message });
  }
}));

const dist = path.join(__dirname, '../../client/dist');
// Xətaların JSON cavabı: gözlənilən xətalar (status ilə) səssizdir, gözlənilməzlər konsola yazılır
app.use('/api', (err: any, _q: Request, res: Response, _n: NextFunction) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server xətası' });
});
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get('*', (_q, res) => res.sendFile(path.join(dist, 'index.html'))); } // client ayrıca Vercel-dədirsə lazım deyil
app.use((e: Error, _q: Request, res: Response, _n: NextFunction) => { console.error(e); res.status(500).json({ error: 'Server xətası' }); });
mongoose.connect(env.MONGO_URI || 'mongodb://127.0.0.1:27017/stp-secret-santa')
  .then(async () => { await Promise.all([Participant.syncIndexes(), Assignment.syncIndexes()]); await Participant.updateMany({ status: 'pending' }, { status: 'confirmed' }); app.listen(+(env.PORT || 5000), () => console.log('API hazırdır')); });
