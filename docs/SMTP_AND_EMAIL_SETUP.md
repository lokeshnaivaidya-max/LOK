# Gmail SMTP, Nodemailer CID & Branded Email Setup — LOK

- **Official Sender & Support Address**: `lokvaultsafe@gmail.com`
- **Website**: `https://lok-snowy.vercel.app`
- **Account Sign-In Methods**: Google and GitHub OAuth only (email OTP login remains disabled).

> **Important Security Boundaries**
> - Never store Gmail App Passwords, SMTP credentials, or `LOK_EMAIL_INTERNAL_SECRET` in frontend code, public `NEXT_PUBLIC_*` / `VITE_*` variables, Git history, or client logs.
> - Email delivery and OTP verification **never** decrypt vault items or recover a forgotten vault passphrase (`AES-256-GCM` decryption strictly requires your local passphrase or an exported `.lok-backup.json` file).
> - Live email sending requires setting the server-side secrets below in **Vercel** and/or **Supabase** first.

---

## 1. Official Logo CID Embedding

All custom LOK emails built by `src/lib/email/templates.ts` and dispatched via `api/send-email.ts` embed the exact repository logo asset (`public/brand/logo.png`) using a Nodemailer inline CID attachment (`cid:lok-official-logo@lok`). Because `public/brand/logo.png` already incorporates `"lock.organize.keep"`, templates omit redundant duplicate captions next to the logo image.

Consistent branded templates cover:
- `welcome` (`docs/email-templates/welcome.html`)
- `recovery_otp` (`docs/email-templates/verification-otp.html`)
- `security_alert` (`docs/email-templates/security-notification.html`)
- `new_device` (`docs/email-templates/new-device.html`)
- `account_notice` (`docs/email-templates/account-notice.html`)

---

## 2. Configure Gmail App Password & Vercel Server-Side Function

1. Sign into the Google account for **`lokvaultsafe@gmail.com`**.
2. Confirm **2-Step Verification** is enabled under **Google Account → Security**.
3. Create a 16-character App Password under **App Passwords** (`https://myaccount.google.com/apppasswords`).
4. In **Vercel Dashboard → Project Settings → Environment Variables**, configure these server-only variables:
   - `GMAIL_SMTP_USER`: `lokvaultsafe@gmail.com`
   - `GMAIL_SMTP_APP_PASSWORD`: Your 16-character Gmail App Password
   - `LOK_EMAIL_INTERNAL_SECRET`: Random 32+ byte secret for server-triggered system notices
5. `POST /api/send-email` verifies either `x-lok-internal-secret` (constant-time comparison) or a valid `Authorization: Bearer <supabase_access_token>` scoped strictly to that signed-in user's verified email address.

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
