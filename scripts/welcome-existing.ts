// Operator-only backfill. Never run during build or on a public request.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import {
  getSupabaseServiceClient, dispatchLokEmailViaSmtp, resolveOfficialLogoPath,
} from '../api/_lib/securityServer.js';

const cohort = '00a514187a914700dae100924220b601507c86e47b90d43ffe584a1fc8a39108';
const marker = 'welcome_backfill_dec16';
type Client = NonNullable<ReturnType<typeof getSupabaseServiceClient>>;

export async function backfill(db: Client, send: typeof dispatchLokEmailViaSmtp, live: boolean) {
  const {data, error} = await db.auth.admin.listUsers({page: 1, perPage: 100});
  if (error || !('nextPage' in data) || data.nextPage) throw Error('Unexpected user list');
  const users = data.users.filter(u => u.email && u.email_confirmed_at &&
    !u.is_anonymous && (!u.banned_until || Date.parse(u.banned_until) <= Date.now()) &&
    Date.parse(u.created_at) <= Date.parse('2026-12-16T16:31:44Z'));
  const digest = createHash('sha256').update(users.map(u => u.id).sort().join(',')).digest('hex');
  if (users.length !== 5 || digest !== cohort ||
      new Set(users.map(u => u.email!.trim().toLowerCase())).size !== 5) {
    throw Error('Unexpected cohort');
  }
  const table = () => db.from('welcome_email_deliveries');
  const counts = {eligible: 0, accepted: 0, skipped: 0, review: 0};
  for (const user of users) {
    const id = user.id;
    const row = await table().select('status,attempts,sent_at').eq('user_id', id).maybeSingle();
    if (row.error) throw Error('Read failed');
    if (row.data && (row.data.status !== 'skipped_existing' || row.data.attempts !== 0 || row.data.sent_at)) {
      counts.skipped++;
      continue;
    }
    counts.eligible++;
    if (!live) continue;
    // Reserve atomically. An interrupted SMTP operation must never auto-retry.
    const hold = {status: 'ambiguous', attempts: 1, claimed_at: new Date().toISOString(), last_error_code: marker};
    const claim = await (row.data
      ? table().update(hold).eq('user_id', id).eq('status','skipped_existing').eq('attempts',0).is('sent_at',null)
      : table().insert({...hold, user_id: id})).select('user_id').maybeSingle();
    if (claim.error?.code === '23505' || (!claim.error && !claim.data)) {
      counts.skipped++;
      continue;
    }
    if (claim.error) throw Error('Reservation failed');
    const current = await db.auth.admin.getUserById(id);
    const u = current.data?.user;
    if (current.error || !u || !u.email_confirmed_at || !u.email || u.email !== user.email ||
        u.is_anonymous || (u.banned_until && Date.parse(u.banned_until) > Date.now())) {
      counts.review++;
      continue;
    }
    const info = await send({template:'welcome', recipientEmail:u.email});
    const saved = await table().update({status:'sent', sent_at:new Date().toISOString(),
      message_id:info.messageId, last_error_code:null}).eq('user_id',id)
      .eq('status','ambiguous').eq('last_error_code',marker).select('user_id').single();
    if (saved.error || !saved.data) throw Error('Review SMTP history');
    counts.accepted++;
  }
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const db = getSupabaseServiceClient();
    const live = process.argv[2] === '--send';
    if (!db || (live && !process.env.GMAIL_SMTP_APP_PASSWORD?.trim())) throw Error();
    resolveOfficialLogoPath();
    const result = await backfill(db, dispatchLokEmailViaSmtp, live);
    console.log(live ? 'SMTP run' : 'Dry run', result);
    if (result.review) process.exitCode = 1;
  } catch {
    console.error('Stopped. Check configuration and delivery records before retrying. Uncertain sends remain blocked.');
    process.exitCode = 1;
  }
}
