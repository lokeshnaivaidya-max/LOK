import { useEffect, useRef, useState } from 'react';
import { requestOtpChallengeApi, verifyOtpChallengeApi } from '../../lib/supabase/sessionManager';

type Purpose = 'vault_reset' | 'passphrase_rotate' | 'recovery_key_manage';
const labels: Record<Purpose, string> = {
  vault_reset: 'Permanently delete your encrypted vault',
  passphrase_rotate: 'Change your vault passphrase',
  recovery_key_manage: 'Change your Personal Recovery Key',
};
type Request = { token: string; purpose: Purpose; resolve: (token: string | null) => void };

function EmailVerification({ request, finish }: { request: Request; finish: (token: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);
  const run = async (verify: boolean) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      if (verify && challenge) {
        const result = await verifyOtpChallengeApi(request.token, { challengeId: challenge, purpose: request.purpose, code });
        finish(result.authorizationToken);
      } else {
        const result = await requestOtpChallengeApi(request.token, request.purpose);
        setChallenge(result.challengeId);
        setCode('');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed. Try again.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <dialog ref={ref} aria-label="Verify sensitive vault action" onCancel={e => { e.preventDefault(); if (!busyRef.current) finish(null); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-black/15 bg-white p-6 text-[#090909] shadow-lg backdrop:bg-black/50 dark:border-white/20 dark:bg-[#171717] dark:text-white">
      <h2 className="font-serif text-2xl">Verify your email</h2>
      <p className="mt-2 text-sm">Confirm: {labels[request.purpose]}. Use a fresh, single-use verification code sent to your account email.</p>
      {challenge && <label className="mt-4 block text-xs">6-digit code
        <input autoFocus inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0,6))}
          className="mt-2 w-full rounded-lg border border-current/25 bg-transparent px-3 py-2 font-mono tracking-widest" />
      </label>}
      {error && <p role="alert" className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" disabled={busy || (!!challenge && code.length !== 6)} onClick={() => void run(!!challenge)}
          className="rounded-lg bg-[#090909] px-4 py-2 text-xs text-white disabled:opacity-40 dark:bg-white dark:text-black">{busy ? 'Please wait…' : challenge ? 'Verify code' : 'Send verification code'}</button>
        {challenge && <button type="button" disabled={busy} onClick={() => void run(false)} className="rounded-lg border px-3 py-2 text-xs">Resend</button>}
        <button type="button" disabled={busy} onClick={() => finish(null)} className="rounded-lg border px-3 py-2 text-xs">Cancel</button>
      </div>
    </dialog>
  );
}

export function useFreshActionAuthorization() {
  const pending = useRef<Request | null>(null);
  const [request, setRequest] = useState<Request | null>(null);
  useEffect(() => () => { pending.current?.resolve(null); pending.current = null; }, []);
  const finish = (token: string | null) => {
    const current = pending.current;
    pending.current = null;
    setRequest(null);
    current?.resolve(token);
  };
  const authorize = (token: string, purpose: Purpose): Promise<string | null> => {
    if (pending.current) return Promise.resolve(null);
    return new Promise(resolve => {
      const next = { token, purpose, resolve };
      pending.current = next;
      setRequest(next);
    });
  };
  return { authorize, dialog: request ? <EmailVerification request={request} finish={finish} /> : null };
}
