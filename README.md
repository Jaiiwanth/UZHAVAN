<div align="center">

<img src="https://raw.githubusercontent.com/Jaiiwanth/jaiiwanth/main/assets/uzhavan.png" alt="ＵＺＨＡＶＡＮ // AGRI-CHAIN INTELLIGENCE — cyberpunk project banner" width="100%" />

<h1>ＵＺＨＡＶＡＮ // AGRI-CHAIN INTELLIGENCE</h1>
<sub>ＥＮＧＩＮＥＥＲＩＮＧ // ＢＵＩＬＤ // ＥＸＰＥＲＩＭＥＮＴ</sub>

</div>

---

A bilingual (English & தமிழ்) agricultural supply-chain and crop-batch tracking web application built with Next.js, TypeScript, and PostgreSQL.

Producers can register harvest lots, generate SHA-256 sealed batch passports (`UZH-2026-XXXXXX`), log confidential field notes, and inspect gross-to-net price realization across farm-gate, aggregation, mandi, and retail stages.

## ◈ ＳＣＲＥＥＮＳＨＯＴＳ

### ◈ ＦＡＲＭＥＲ ＤＡＳＨＢＯＡＲＤ
![Farmer Dashboard](docs/screenshots/dashboard.png)

### ◈ ＳＩＭＵＬＡＴＩＯＮ ＷＯＲＫＢＥＮＣＨ — ＣＯＭＰＡＲＥ ＡＬＴＥＲＮＡＴＩＶＥ ＤＩＳＰＡＴＣＨ ＣＨＡＮＮＥＬＳ
![Simulation Workbench](docs/screenshots/simulation-workbench.jpg)

### ◈ ＡＵＴＯＮＯＭＯＵＳ ＤＥＣＩＳＩＯＮ ＣＯＣＫＰＩＴ — ＴＨＥ ＦＡＲＭＥＲ ＤＥＣＩＤＥＳ
![Autonomous Decision Cockpit](docs/screenshots/decision-cockpit.jpg)

## ◈ ＫＥＹ ＣＡＰＡＢＩＬＩＴＩＥＳ

- **Batch Registration & Crop Passport**: Create produce lots with weight, variety, grade, and farm location, sealed with a SHA-256 hash and shareable QR passport.
- **Supply Chain & Price Breakdown**: Track custody stages from farm gate to retail and inspect logistics, wastage, and market deductions.
- **Channel Simulation**: Compare net returns across direct mandi sales, FPO collective aggregation, and farm-gate buyers.
- **Confidential Field Notes**: Record producer notes scoped strictly to the authenticated account.
- **Bilingual Interface**: Full English and Tamil (`தமிழ்`) UI support.

## ◈ ＰＲＩＶＡＣＹ & ＳＥＣＵＲＩＴＹ

See [SECURITY.md](SECURITY.md) for the full threat model and deployment checklist.

- **Strict Session Authentication**: Signed `HttpOnly` cookie sessions (HMAC-SHA256 with constant-time verification) and PBKDF2-SHA512 password hashing (120,000 iterations).
- **Per-User Data Isolation**: All batch, stage, note, and transaction API endpoints verify session ownership (`user_id`) before reading or writing records.
- **Brute-Force & Abuse Protection**: Sliding-window IP rate limiting on login, signup, and batch creation endpoints.
- **Zero Client PII Storage**: User profile data is never written to `localStorage`.
- **Hardened HTTP Headers**: `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Strict-Transport-Security`, and `X-Robots-Tag: noindex, nofollow, noarchive` (plus `robots.txt`).

## ◈ ＴＥＣＨ ＳＴＡＣＫ

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4
- **Database**: PostgreSQL (`pg`) with automatic `pg-mem` local fallback for development
- **Auth & Crypto**: Node.js `crypto` (PBKDF2-SHA512, HMAC-SHA256, `timingSafeEqual`)

## ◈ ＧＥＴＴＩＮＧ ＳＴＡＲＴＥＤ

### ◈ ＰＲＥＲＥＱＵＩＳＩＴＥＳ

- Node.js 20+
- npm
- PostgreSQL (optional for local development; falls back to local `pg-mem` storage if `DATABASE_URL` is unset)

### ◈ ＳＥＴＵＰ

1. Clone the repository and install dependencies:
   ```bash
   git clone git@github.com:Jaiiwanth/UZHAVAN.git
   cd UZHAVAN
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Update `.env.local` with your `DATABASE_URL` and a strong random `SESSION_SECRET` (`openssl rand -hex 32`).

3. Initialize the database schema (if using an external PostgreSQL instance):
   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```

4. Start the development server (or use the Python launcher to start and open your browser automatically):
   ```bash
   npm run run.py
   ```
   Or directly:
   ```bash
   python3 run.py
   ```
   Open [http://localhost:3000](http://localhost:3000).

## ◈ ＳＣＲＩＰＴＳ

| Command | Description |
| --- | --- |
| `npm run run.py` | Start app via `run.py` and open in browser |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle and run type checks |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

## ◈ ＰＲＯＪＥＣＴ ＬＡＹＯＵＴ

```text
src/
├── app/
│   ├── api/            # Auth & batch REST endpoints
│   ├── batch/[id]/     # Batch workstation & CropChain view
│   ├── dashboard/      # Producer batch dashboard
│   └── login/          # Sign in & registration
├── components/         # UI modules (passport, chain, simulation, layout)
├── contexts/           # Auth and language providers
├── lib/
│   ├── db/             # PostgreSQL pool, schema init, crypto helpers
│   ├── security.ts     # Rate limiter, session & ownership guards
│   └── service.ts      # Client API wrapper
└── translations/       # English and Tamil localization dictionaries
```
