import { useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { getInstallState, installInstructions, promptInstall, subscribeInstallState } from '../../lib/pwa/install';

/** Native PWA install, with a manual browser guide where no install event exists. */
export function InstallAppButton({ className = '' }: { className?: string }) {
  const state = useSyncExternalStore(subscribeInstallState, getInstallState, () => 'manual' as const);
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  if (state === 'installed') return null;

  const install = async () => {
    if (state === 'prompt') {
      setBusy(true);
      const result = await promptInstall();
      setBusy(false);
      if (result !== 'unavailable') return; // Respect a dismissed browser prompt.
    }
    dialog.current?.showModal();
  };

  return <>
    <button type="button" className={className} disabled={busy} onClick={() => { void install(); }}>
      {busy ? 'Opening install…' : 'Install L.O.K'}
    </button>
    {typeof document !== 'undefined' && createPortal(
      <dialog ref={dialog} aria-label="Install L.O.K" className="m-auto max-w-sm w-[calc(100%-2rem)] rounded-2xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#171717] text-[#090909] dark:text-white p-6 shadow-lg backdrop:bg-black/50">
        <h2 className="font-serif text-2xl mb-3">Install L.O.K.</h2>
        <p className="text-sm leading-relaxed mb-3">{installInstructions(navigator.userAgent, navigator.maxTouchPoints)}</p>
        <p className="text-xs leading-relaxed opacity-75 mb-5">No extension or app store purchase needed. An internet connection is still required to access your vault.</p>
        <form method="dialog"><button autoFocus className="rounded-full w-full bg-[#090909] dark:bg-white text-white dark:text-black py-3 text-sm font-medium">Done</button></form>
      </dialog>, document.body
    )}
  </>;
}
