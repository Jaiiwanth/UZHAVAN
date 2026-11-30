# Security & Privacy Policy

UZHAVAR OS handles farm provenance records, harvest quantities, confidential field notes, and settlement transactions. Protecting producer privacy and preventing unauthorized access are core requirements of the platform.

## Threat Model & Mitigations

| Threat | Mitigation |
| --- | --- |
| **Account Takeover / Brute Force** | PBKDF2-SHA512 password hashing (120,000 iterations, per-user 16-byte random salt) with `crypto.timingSafeEqual` verification, plus sliding-window IP rate limiting on `/api/auth/login` (10 req / 15 min) and `/api/auth/signup` (5 req / hr). |
| **Session Hijacking / Forgery** | Sessions are stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production) signed with HMAC-SHA256. Signature verification uses constant-time comparison. No user PII is persisted in `localStorage`. |
| **Broken Access Control / IDOR** | Every batch endpoint (`/api/batches`, `/api/batches/[id]`, `/stages`, `/notes`, `/transactions`) authenticates the signed session cookie and scopes SQL queries to `user_id`. Unauthenticated header overrides are rejected. |
| **XSS, Clickjacking & Data Exfiltration** | Strict HTTP response headers enforced via `next.config.ts`: `Content-Security-Policy` (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, and `Strict-Transport-Security`. |
| **Search Engine & Scraper Exposure** | `X-Robots-Tag: noindex, nofollow, noarchive` header and `public/robots.txt` (`Disallow: /`) prevent indexing of private producer data. |
| **Error & Stack Trace Leakage** | API routes return generic error messages to clients and log details only to server stdout/stderr. |

## Production Deployment Checklist

1. Generate a strong `SESSION_SECRET` (minimum 32 random characters):
   ```bash
   openssl rand -hex 32
   ```
2. Serve the application strictly over HTTPS so `Secure` session cookies and HSTS (`Strict-Transport-Security`) are enforced.
3. Configure `DATABASE_URL` with TLS enabled (`sslmode=require`) and restrict database network access to the application host.
4. Never commit `.env.local`, `.env.production`, or `db/uzhavar_pg_data.json` to version control.

## Reporting a Vulnerability

If you discover a security or privacy issue, please open a private security advisory on the repository rather than posting exploit details in a public issue.
