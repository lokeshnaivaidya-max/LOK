import React, { useEffect, useRef, useState } from 'react';
import { Fingerprint, Loader2 } from 'lucide-react';
import type { PasskeyListItem } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { accountPasskeyError, browserSupportsAccountPasskeys } from '../../lib/supabase/accountPasskeys';

const buttonClass = 'rounded-lg border border-[#090909]/15 dark:border-white/16 px-3 py-1.5 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const textClass = 'text-xs text-[#535353] dark:text-[#BBBBBB]';

function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

export function AccountPasskeySettings() {
  const [passkeys, setPasskeys] = useState<PasskeyListItem[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rename, setRename] = useState<{id: string; name: string} | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const pending = useRef(true);
  const mounted = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const supported = browserSupportsAccountPasskeys();

  async function refresh() {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Sign-in unavailable');
    const { data, error: listError } = await supabase.auth.passkey.list();
    if (listError || !Array.isArray(data)) throw listError ?? new Error('Passkey list unavailable');
    if (mounted.current) setPasskeys(data);
  }

  useEffect(() => {
    mounted.current = true;
    let active = true;
    refresh().catch(err => {
      if (active) setError(accountPasskeyError(err, 'manage'));
    }).finally(() => {
      if (active) { pending.current = false; setBusy(false); }
    });
    return () => { active = false; mounted.current = false; abortRef.current?.abort(); };
  }, []);

  async function run(action: 'register' | 'manage', operation: () => Promise<void>, success = '') {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await operation();
      if (mounted.current && success) setNotice(success);
    } catch (err) {
      if (mounted.current) setError(accountPasskeyError(err, action));
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const register = () => run('register', async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !supported) throw new Error('Passkey unavailable');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const { data, error: registrationError } = await supabase.auth.registerPasskey({options: {signal: controller.signal}});
      if (registrationError || !data?.id) throw registrationError ?? new Error('Passkey not registered');
      // Add verified metadata immediately; never treat a refresh failure as an
      // unsuccessful creation (which could cause confusing duplicate attempts).
      if (mounted.current) setPasskeys(current => [...(current ?? []).filter(p => p.id !== data.id), data]);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, 'Passkey created. You can use it next time you sign in.');

  const saveName = (event: React.FormEvent) => {
    event.preventDefault();
    if (!rename || !rename.name.trim()) return;
    const {id, name} = rename;
    void run('manage', async () => {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Sign-in unavailable');
      const { data, error: updateError } = await supabase.auth.passkey.update({passkeyId: id, friendlyName: name.trim()});
      if (updateError || !data) throw updateError ?? new Error('Rename failed');
      if (mounted.current) {
        setPasskeys(current => current?.map(p => p.id === id ? {...p, ...data} : p) ?? null);
        setRename(null);
      }
    }, 'Passkey renamed.');
  };

  const deletePasskey = (id: string) => run('manage', async () => {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Sign-in unavailable');
    const { error: deleteError } = await supabase.auth.passkey.delete({passkeyId: id});
    if (deleteError) throw deleteError;
    if (mounted.current) {
      setPasskeys(current => current?.filter(p => p.id !== id) ?? null);
      setRemove(null);
    }
  }, 'Passkey removed. Existing sessions and vault data are unchanged.');

  return (
    <section className="py-5 space-y-3" aria-labelledby="account-passkeys-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h3 id="account-passkeys-heading" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
            <Fingerprint className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" /> Account passkeys
          </h3>
          <p className={textClass + ' mt-0.5'}>Sign in with a fingerprint, face, device PIN or security key. Your vault still requires its separate passphrase; this is not device recovery.</p>
        </div>
        <button type="button" className={buttonClass} onClick={() => void register()} disabled={busy || !supported || passkeys === null}>Add passkey</button>
      </div>
      {!supported && <p className={textClass}>Passkey creation requires a compatible browser on the official L.O.K. website.</p>}
      {busy && <div role="status" className={textClass + ' flex items-center gap-2'}><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {passkeys === null ? 'Loading passkeys…' : 'Processing passkey request…'}</div>}
      {error && <div role="alert" className="text-xs text-[#B94A48] dark:text-[#F87171]">{error}</div>}
      {notice && <p role="status" className={textClass}>{notice}</p>}
      {passkeys === null && !busy && <button type="button" className={buttonClass} onClick={() => void run('manage', refresh)}>Retry loading passkeys</button>}
      {passkeys?.length === 0 && <p className={textClass}>No account passkeys registered yet.</p>}
      {(passkeys ?? []).map(passkey => (
        <div key={passkey.id} className="border-t border-[#090909]/8 dark:border-white/10 pt-3 space-y-2">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium break-all">{passkey.friendly_name || 'Passkey'}</p>
              <p className={textClass}>{formatDate(passkey.created_at) && 'Added ' + formatDate(passkey.created_at)}{passkey.last_used_at && ' · Last used ' + formatDate(passkey.last_used_at)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonClass} disabled={busy} onClick={() => {setRename({id: passkey.id, name: passkey.friendly_name || 'Passkey'}); setRemove(null);}}>Rename</button>
              <button type="button" className={buttonClass} disabled={busy} onClick={() => {setRemove(passkey.id); setRename(null);}}>Remove</button>
            </div>
          </div>
          {rename?.id === passkey.id && <form className="flex flex-wrap items-center gap-2" onSubmit={saveName}>
            <input aria-label="Passkey name" required maxLength={120} value={rename.name} onChange={event => setRename({...rename, name: event.target.value})} className="min-w-0 flex-1 bg-transparent border-b border-[#090909]/20 dark:border-white/20 py-1 text-xs focus:outline-none" />
            <button type="submit" disabled={busy || !rename.name.trim()} className={buttonClass}>Save name</button>
            <button type="button" disabled={busy} className={buttonClass} onClick={() => setRename(null)}>Cancel</button>
          </form>}
          {remove === passkey.id && <div className="space-y-2">
            <p className={textClass}>Remove this account passkey? It can no longer sign in. Use another passkey or Google/GitHub to access your account.</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} className="rounded-lg bg-[#B94A48] text-white px-3 py-1.5 text-xs disabled:opacity-50" onClick={() => void deletePasskey(passkey.id)}>Confirm remove</button>
              <button type="button" disabled={busy} className={buttonClass} onClick={() => setRemove(null)}>Cancel</button>
            </div>
          </div>}
        </div>
      ))}
    </section>
  );
}
