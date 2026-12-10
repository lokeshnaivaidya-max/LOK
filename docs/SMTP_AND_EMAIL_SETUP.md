# Gmail SMTP, Nodemailer CID & Branded Email Setup — LOK

- **Official Sender & Support Address**: `lokvaultsafe@gmail.com`
- **Website**: `https://lok-snowy.vercel.app`
- **Account Sign-In Methods**: Google and GitHub OAuth only (email OTP login remains disabled).

> **Important Security Boundaries**
> - Never store Gmail App Passwords, SMTP credentials, `SUPABASE_SERVICE_ROLE_KEY`, `LOK_OTP_HMAC_SECRET`, or `LOK_EMAIL_INTERNAL_SECRET` in frontend code, public `VITE_*` variables, Git history, or client logs.
> - Email delivery and OTP verification **never** decrypt vault items by themselves (`AES-256-GCM` decryption strictly requires your local vault passphrase, your offline Personal Recovery Key, or an exported `.lok-backup.json` file).
> - Live email sending and server-side OTP verification require setting the server-side secrets below in **Vercel** and applying the SQL migrations (`20260102000001`, `20260102000002`, `20260102000003`, `20260103000001`, and `20260104000001`) in **Supabase**.

---

## 1. Official Logo CID Embedding

All custom LOK emails built by `src/lib/email/templates.ts` and dispatched via `api/send-email.ts`, `api/otp-request.ts`, `api/recovery-complete.ts`, and `api/delete-account.ts` embed `public/brand/logo.png` using a Nodemailer inline CID attachment (`cid:lok-official-logo@lok`) with Vercel `includeFiles` configured in `vercel.json`.

Consistent branded templates cover:
- `welcome` (`docs/email-templates/welcome.html`) — automatically triggered after verified new-user authentication and atomically deduplicated one-time dispatch per user via `claim_welcome_email_delivery` and `finalize_welcome_email_delivery`
- `recovery_otp` (`docs/email-templates/verification-otp.html`) — generated strictly server-side by `/api/otp-request` using `crypto.randomInt` + HMAC-SHA256 challenge storage
- `security_alert` (`docs/email-templates/security-notification.html`) — generated from `SERVER_SECURITY_EVENT_CATALOG` (browser callers select catalog event keys only, never arbitrary bodies)
- `new_device` (`docs/email-templates/new-device.html`)
- `account_notice` (`docs/email-templates/account-notice.html`)

---

## 2. Configure Gmail App Password & Vercel Server-Side Functions

1. Sign into the Google account for **`lokvaultsafe@gmail.com`**.
2. Confirm **2-Step Verification** is enabled under **Google Account → Security**.
3. Create a 16-character App Password under **App Passwords** (`https://myaccount.google.com/apppasswords`).
4. Keep the existing public Supabase/Vercel variables as configured: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`. The app continues to support these exact names; you do not need to rename or duplicate them as `VITE_*`. The build exposes only the explicitly allowlisted public values.
5. In **Vercel Dashboard → Project Settings → Environment Variables**, configure these **server-only** variables:
   - `GMAIL_SMTP_USER`: `lokvaultsafe@gmail.com`
   - `GMAIL_SMTP_APP_PASSWORD`: Your 16-character Gmail App Password
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase project `service_role` key (used strictly inside `/api/*` functions)
   - `LOK_OTP_HMAC_SECRET`: Random 32+ byte secret for HMAC-SHA256 OTP/token hashing
   - `LOK_EMAIL_INTERNAL_SECRET`: Random 32+ byte secret for internal system email hooks
6. Verify Origin allowlist in `api/_lib/securityServer.ts` matches your Vercel production domain (`https://lok-snowy.vercel.app`) and optional `LOK_ALLOWED_ORIGINS` env var.

---

## 3. Configure Custom SMTP in Supabase Dashboard

In **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**:

1. Enable **Custom SMTP**.
2. Enter:
   - **Sender email**: `lokvaultsafe@gmail.com`
   - **Sender name**: `LOK`
   - **Host**: `smtp.gmail.com`
   - **Port**: `465` (SSL/TLS) or `587` (STARTTLS)
   - **Username**: `lokvaultsafe@gmail.com`
   - **Password**: Your 16-character Gmail App Password
   - **Minimum interval per user**: `60` seconds
3. If pasting HTML templates directly into **Supabase → Authentication → Email Templates** (where CID attachments cannot be uploaded), replace `cid:lok-official-logo@lok` with `https://lok-snowy.vercel.app/brand/logo.png`.
