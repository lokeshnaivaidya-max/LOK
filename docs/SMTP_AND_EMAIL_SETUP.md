# Supabase Custom SMTP & Branded Email Setup — LOK

- **Official Sender & Support Address**: `lokvaultsafe@gmail.com`
- **Website**: `https://lok-snowy.vercel.app`
- **Account Sign-In Methods**: Google and GitHub OAuth only (email OTP login is intentionally disabled unless explicitly approved and configured).

> **Important Security Boundaries**
> - Never place Gmail App Passwords, SMTP passwords, or API tokens into frontend code, `.env*` committed to Git, `NEXT_PUBLIC_*` Vercel variables, or client logs.
> - Email delivery and OTP verification **never** decrypt vault items or recover a forgotten vault passphrase (`AES-256-GCM` decryption strictly requires your local passphrase or an exported `.lok-backup.json` file).
> - Custom SMTP is **not active** until you complete the Supabase Dashboard steps below and send a test message.

---

## 1. Generate a Gmail App Password

1. Sign into the Google account for **`lokvaultsafe@gmail.com`**.
2. Ensure **2-Step Verification** is turned on in **Google Account → Security**.
3. Open **App Passwords** (`https://myaccount.google.com/apppasswords`).
4. Create a 16-character App Password named `Supabase LOK SMTP` and store it strictly in your Supabase Dashboard (never in this repository).

---

## 2. Configure Custom SMTP in Supabase

In your **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**:

1. Toggle **Enable Custom SMTP** on.
2. Fill in the following values:
   - **Sender email**: `lokvaultsafe@gmail.com`
   - **Sender name**: `LOK`
   - **Host**: `smtp.gmail.com`
   - **Port number**: `587` (STARTTLS) or `465` (SSL/TLS)
   - **Username**: `lokvaultsafe@gmail.com`
   - **Password**: Your 16-character Gmail App Password
   - **Minimum interval per user**: `60` seconds
3. Save changes.

---

## 3. Install Branded LOK Email Templates

In **Supabase Dashboard → Authentication → Email Templates**:

1. Copy the HTML contents of `docs/email-templates/verification-otp.html` into the verification / confirmation template (using Supabase's `{{ .Token }}` Go template variable for the code).
2. Copy `docs/email-templates/security-notification.html` for security alerts (`{{ .Email }}`).
3. Confirm all template links and the LOK logo image resolve cleanly against `https://lok-snowy.vercel.app/brand/logo.png`.

---

## 4. Verify End-to-End Delivery

1. Keep **Phone / Email OTP sign-in disabled** under **Authentication → Providers → Email** unless explicitly desired—keep **Google** and **GitHub** enabled as the sole sign-in methods.
2. Trigger a Supabase test email (or account security alert) from the Supabase Dashboard and confirm the sender displays **`LOK <lokvaultsafe@gmail.com>`** without SPF/DKIM rejection.
