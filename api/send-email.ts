import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import {
  LOK_CID_LOGO,
  LOK_OFFICIAL_EMAIL,
  renderLokEmailTemplate,
} from '../src/lib/email/templates';

const sendEmailSchema = z.object({
  template: z.enum(['welcome', 'recovery_otp', 'security_alert', 'new_device', 'account_notice']),
  to: z.string().email().max(240),
  recipientName: z.string().max(120).optional(),
  otpCode: z.string().min(4).max(16).optional(),
  expiresInMinutes: z.number().int().min(1).max(1440).optional(),
  deviceSummary: z.string().max(200).optional(),
  locationHint: z.string().max(120).optional(),
  ipMasked: z.string().max(64).optional(),
  alertAction: z.string().max(200).optional(),
  noticeHeading: z.string().max(160).optional(),
  noticeBody: z.string().max(2000).optional(),
});

function constantTimeMatch(provided: string | undefined, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function verifySupabaseBearerUser(
  authHeader: string | undefined
): Promise<{ id: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  if (!supabaseUrl || !publishableKey) return null;

  const res = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: publishableKey,
    },
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: string; email?: string };
  if (!user?.id) return null;
  return { id: user.id, email: user.email };
}

function resolveOfficialLogoPath(): string {
  const publicDir = path.resolve(process.cwd(), 'public');
  const candidate = path.resolve(publicDir, 'brand', 'logo.png');
  if (!candidate.startsWith(publicDir + path.sep) || !fs.existsSync(candidate)) {
    throw new Error('Official LOK logo asset not found.');
  }
  return candidate;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const internalSecret = process.env.LOK_EMAIL_INTERNAL_SECRET?.trim();
  const providedSecret = req.headers['x-lok-internal-secret'];
  const headerSecret = Array.isArray(providedSecret) ? providedSecret[0] : providedSecret;
  const isInternalAuthorized = constantTimeMatch(headerSecret, internalSecret);

  let verifiedUser: { id: string; email?: string } | null = null;
  if (!isInternalAuthorized) {
    const authHeader = req.headers.authorization;
    verifiedUser = await verifySupabaseBearerUser(
      Array.isArray(authHeader) ? authHeader[0] : authHeader
    );
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required to dispatch email notifications.' });
      return;
    }
  }

  const parsed = sendEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email payload.' });
    return;
  }

  // Non-internal requests can only send notifications strictly to the authenticated user's verified email
  if (!isInternalAuthorized) {
    if (
      !verifiedUser?.email ||
      verifiedUser.email.toLowerCase() !== parsed.data.to.toLowerCase()
    ) {
      res.status(403).json({ error: 'Recipients are restricted to your verified account email.' });
      return;
    }
    if (parsed.data.template === 'recovery_otp') {
      res.status(403).json({ error: 'OTP dispatch requires server-authorized workflow.' });
      return;
    }
  }

  const smtpUser = (process.env.GMAIL_SMTP_USER || LOK_OFFICIAL_EMAIL).trim();
  const smtpPass = (process.env.GMAIL_SMTP_APP_PASSWORD || '').trim();
  if (!smtpPass) {
    res.status(503).json({
      error:
        'Gmail SMTP is not configured on this deployment yet. Set GMAIL_SMTP_APP_PASSWORD in Vercel Environment Variables.',
    });
    return;
  }

  try {
    const logoPath = resolveOfficialLogoPath();
    const rendered = renderLokEmailTemplate({
      ...parsed.data,
      recipientEmail: parsed.data.to,
      logoSrc: `cid:${LOK_CID_LOGO}`,
    });

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const info = await transporter.sendMail({
      from: `LOK <${smtpUser}>`,
      to: parsed.data.to,
      replyTo: LOK_OFFICIAL_EMAIL,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      attachments: [
        {
          filename: 'lok-logo.png',
          path: logoPath,
          cid: LOK_CID_LOGO,
          contentDisposition: 'inline',
        },
      ],
    });

    res.status(200).json({ ok: true, messageId: info.messageId });
  } catch {
    res.status(500).json({ error: 'Unable to send email notification at this time.' });
  }
}
