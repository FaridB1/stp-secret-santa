# Canlıya çıxarma: GitHub → Railway (server) + Vercel (client)

## 1. GitHub-a yükləmə
```
git init
git add .
git commit -m "STP Secret Santa"
git branch -M main
git remote add origin https://github.com/FaridB1/stp-secret-santa.git
git push -u origin main
```
`.env` faylı `.gitignore`-dadır və yüklənmir. Parollar GitHub-a düşməməlidir.

## 2. Server → Railway
1. railway.com → New Project → Deploy from GitHub repo → `stp-secret-santa`.
2. Service → Settings → **Root Directory = `server`**.
3. Eyni layihədə **+ New → Database → MongoDB** əlavə edin. Server servisinin Variables bölməsində `MONGO_URI` = `${{MongoDB.MONGO_URL}}` (və ya Atlas bağlantısı).
4. Variables: `NODE_ENV=production`, `JWT_SECRET` (uzun təsadüfi), `ADMIN_PASSWORD`, `ALLOWED_DOMAINS=stp.az`, `MAIL_FROM`, `BREVO_API_KEY` (və ya `RESEND_API_KEY`), `DEV_SHOW_OTP=false`.
5. Settings → Networking → **Generate Domain**. Alınan ünvan: `https://XXXX.up.railway.app`. Yoxlayın: `/api/health` → `{"ok":true}`.

Qeyd: Railway pulsuz/Hobby planda SMTP (Gmail) portları bağlıdır. Ona görə e-poçt HTTP API ilə (Brevo/Resend) göndərilir.

## 3. Client → Vercel
1. `client/vercel.json` faylında `RAILWAY-DOMENINIZ.up.railway.app` hissəsini Railway ünvanı ilə əvəz edib commit + push edin.
2. vercel.com → Add New → Project → repo-nu seçin → **Root Directory = `client`** (Framework: Vite avtomatik tapılır) → Deploy.
3. Sayt `https://....vercel.app` ünvanında açılır. Admin: `https://....vercel.app/#admin`.

`/api` sorğuları Vercel tərəfindən Railway-ə yönləndirilir (vercel.json rewrites), ona görə CORS lazım deyil.

## 4. Yoxlama siyahısı
- Admin → Tədbir → "Test göndər": e-poçt gəlir?
- Admin → İştirakçılar → Excel import.
- İştirakçı kimi e-poçtla daxil olub kodu yoxlayın.
