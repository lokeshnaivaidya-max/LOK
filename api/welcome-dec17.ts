import type { VercelRequest, VercelResponse } from '@vercel/node';
import { constantTimeMatch, sha256Hex, getSupabaseServiceClient, dispatchLokEmailViaSmtp } from './_lib/securityServer.js';

// Temporary operator-only batch. No recipient, subject or content is accepted from the request.
const batch = 'welcome-dec17-2026-01';
const cohort = '6871d181474aebae8b6b1e34493fd0d8721699d5520a0d53d534f426cdb47d26';
const setup = '7ff25911470bb8169e2d3b62c755771ddcf4a22dde4f9e30228f447dccc80a23';
const repeat = '0aa1d0db39470846522abc1bdd737b3d4b7d81c61131d20f25a1bf572048f12f';
const operatorHash = '6773e49f61ae74049ef903758e0adf7ee608246c173bcd739d1e12a210f94194';
const fingerprint = (u: {id:string;email?:string}) => u.id + ':' + u.email;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const token = req.headers['x-lok-batch'];
  if (process.env.VERCEL_ENV !== 'production' || req.headers.host !== 'lok-snowy.vercel.app' ||
      req.method !== 'POST' || Date.now() >= Date.parse('2026-12-17T02:12:00Z') ||
      typeof token !== 'string' || token.length !== 64 || !constantTimeMatch(sha256Hex(token), operatorHash)) {
    return res.status(404).end();
  }
  const db = getSupabaseServiceClient();
  if (!db || !process.env.GMAIL_SMTP_APP_PASSWORD?.trim()) return res.status(503).end();
  try {
    const {data,error} = await db.auth.admin.listUsers({page:1,perPage:100});
    if (error || !('nextPage' in data) || data.nextPage) return res.status(503).end();
    const eligible = (u: typeof data.users[number]) => u.email && u.email_confirmed_at && !u.is_anonymous &&
      (!u.banned_until || Date.parse(u.banned_until) <= Date.now()) &&
      Date.parse(u.created_at) <= Date.parse('2026-12-17T01:45:15Z');
    const users = data.users.filter(eligible);
    if (users.length !== 6 || sha256Hex(users.map(fingerprint).sort().join(',')) !== cohort)
      return res.status(409).end();
    if (req.headers['x-lok-mode'] === 'check') return res.status(200).json({eligible:6});
    if (req.headers['x-lok-mode'] !== 'send') return res.status(400).end();
    const counts = {accepted:0, skipped:0, review:0};
    const table = () => db.from('welcome_email_deliveries');
    async function deliver(user: typeof users[number]) {
      const id = user.id;
      const key = sha256Hex(fingerprint(user));
      const current = await db!.auth.admin.getUserById(id);
      const u = current.data?.user;
      if (current.error || !u || !eligible(u) || !u.email || fingerprint(u) !== fingerprint(user)) return 'skipped';
      const row = await table().select('status,attempts,sent_at,message_id').eq('user_id',id).maybeSingle();
      if (row.error) return 'review';
      if (key === repeat) {
        if (row.data?.status !== 'sent') return 'skipped';
        // A unique per-user reservation protects the explicitly approved resend.
        const lock = await db!.from('email_dispatch_log').insert({user_id:id,template:'welcome',event_key:'batch_reservation',dedup_key:batch+'-reserved',status:'skipped'});
        if (lock.error) return lock.error.code === '23505' ? 'skipped' : 'review';
      } else {
        if (row.data && (row.data.status !== 'skipped_existing' || row.data.attempts !== 0 ||
            row.data.sent_at || row.data.message_id)) return 'skipped';
        const hold = {status:'ambiguous',attempts:1,claimed_at:new Date().toISOString(),last_error_code:batch};
        const claim = await (row.data ? table().update(hold).eq('user_id',id).eq('status','skipped_existing')
          .eq('attempts',0).is('sent_at',null).is('message_id',null) : table().insert({...hold,user_id:id}))
          .select('user_id').maybeSingle();
        if (claim.error) return claim.error.code === '23505' ? 'skipped' : 'review';
        if (!claim.data) return 'skipped';
      }
      const info = await dispatchLokEmailViaSmtp(key === setup ? {
        template:'account_notice',recipientEmail:u.email,noticeHeading:'Welcome to LOK',
        noticeBody:'Your account is ready. Sign in at https://lok-snowy.vercel.app/vault to create your vault passphrase. Save your Personal Recovery Key somewhere safe.'
      } : {template:'welcome',recipientEmail:u.email});
      const log = await db!.from('email_dispatch_log').insert({user_id:id,template:'welcome',event_key:'welcome',dedup_key:batch,status:'sent'});
      if (key !== repeat) {
        const saved = await table().update({status:'sent',sent_at:new Date().toISOString(),message_id:info.messageId,last_error_code:null})
          .eq('user_id',id).eq('status','ambiguous').eq('last_error_code',batch).select('user_id').single();
        if (saved.error || !saved.data) return 'review';
      }
      return log.error ? 'review' : 'accepted';
    }
    for (let i=0; i<users.length; i+=2) {
      const result = await Promise.allSettled(users.slice(i,i+2).map(deliver));
      for (const r of result) counts[r.status === 'fulfilled' ? r.value : 'review']++;
    }
    return res.status(200).json(counts);
  } catch { return res.status(503).end(); }
}
