# STP Secret Santa
React + Vite + TypeScript + SCSS + three.js · Node.js + Express + MongoDB

## Qurulum
1. MongoDB işlək olsun. `server/.env` faylında `JWT_SECRET`, `ADMIN_PASSWORD`, `ALLOWED_DOMAINS`, SMTP məlumatlarını doldurun. Production-da `DEV_SHOW_OTP=false`.
2. `npm run install:all` → `npm run dev` (sayt: :5173, admin: :5173/#admin)
3. Production: `npm run build && npm start`

## Axın
Admin: tədbir yaradır (ad, son tarix, büdcə) → iştirakçıları Excel/əl ilə əlavə edir → qeydiyyatı açır → təsdiq statusunu izləyir → püşkü başladır → bağlayır → arxivləşdirir.
Əməkdaş: e-poçt + 6 rəqəmli birdəfəlik kod (OTP) ilə daxil olur → iştirakı təsdiqləyir → arzu siyahısı yazır → püşkdən sonra yalnız öz nəticəsini görür, anonim mesaj göndərir/alır.

## Təhlükəsizlik / alqoritm
- Püşk yalnız təsdiqləyənlər arasında, crypto.randomInt ilə Fisher-Yates + rədd sınağı (heç kim özünə və A↔B cütünə düşmür).
- Atomik `open→drawing→drawn` keçidi: püşk yalnız bir dəfə. Reset/update endpoint-i yoxdur, unikal indekslər təkrarın qarşısını alır. Xəta olarsa təyinatlar silinib status `open`-ə qayıdır.
- Təyinatlar ayrı `assignments` kolleksiyasındadır, admin API-si onu qaytarmır. Anonim mesajlarda göndərən saxlanmır.
- Qeyd: DB-yə birbaşa girişi olan şəxs `assignments`-ə baxa bilər. Tam kriptoqrafik gizlilik üçün DB girişini məhdudlaşdırın.

## E-poçt (Gmail) qurulumu
1. Google hesab → Təhlükəsizlik → 2 mərhələli doğrulamanı aç.
2. https://myaccount.google.com/apppasswords → ad: STP Secret Santa → 16 simvollu parolu kopyala.
3. `server/.env`: `SMTP_USER=...@gmail.com`, `SMTP_PASS=<app password>`, `SMTP_HOST=` və `MAIL_FROM=` boş, `DEV_SHOW_OTP=false`.
4. Serveri dayandır və yenidən işlət. Terminalda `✅ SMTP hazırdır` yazılmalıdır. Admin paneldə "📧 Test mail" ilə yoxla.

## Dizayn / 3D (v2)
- Şrift: Space Grotesk (öz serverdən, `@fontsource`), Azərbaycan hərfləri (ə ı ğ ş ç ö ü) dəstəklənir.
- Giriş qapısı → "Daxil ol" kliki musiqini də başladır. Musiqi: `client/public/newyear.mp3`.
- 3D: `client/src/Scene.tsx` (səhnə), `Logo3D.tsx` (logo `logoPath.ts`-dən həqiqi 3D-yə çevrilib), `Particles.tsx` (qar, işıqlı küknarlar, adın hissəciklərlə formalaşması).
- Zəif cihazlarda hissəcik sayı avtomatik azalır, FPS düşəndə piksel sıxlığı endirilir.

## Rahat istifadə (v3)
- Giriş: e-poçt → 6 rəqəmli kod; kod yazılan kimi avtomatik daxil olur, "yenidən göndər" (60s) və "e-poçtu dəyiş" var. Giriş 7 gün yadda qalır.
- Admin paneldə "Püşkatma tarixi və saatı" sahəsi var; istifadəçilərə giriş səhifəsində və hər addımda tarix, saat (Bakı vaxtı) və geri sayım göstərilir. Püşkatmanı admin əl ilə başladır (tarix yalnız məlumat üçündür).
