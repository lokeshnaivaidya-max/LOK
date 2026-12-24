type BrowserInstallEvent = Event & {
  prompt: () => Promise<{ outcome?: 'accepted' | 'dismissed' } | void>;
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export type InstallState = 'prompt' | 'manual' | 'installed';
let pending: BrowserInstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());

export function getInstallState(): InstallState {
  if (typeof window === 'undefined') return 'manual';
  if (installed || window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true) return 'installed';
  return pending ? 'prompt' : 'manual';
}

export function subscribeInstallState(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

if (typeof window !== 'undefined') {
  // Capture the one-shot prompt before the first UI opens. No storage or analytics.
  window.addEventListener('beforeinstallprompt', event => {
    const candidate = event as BrowserInstallEvent;
    if (typeof candidate.prompt !== 'function') return;
    event.preventDefault();
    pending = candidate;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    pending = null;
    emit();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', emit);
}

/** Must be invoked from a click, not an effect. The event can only be used once. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = pending;
  if (!event) return 'unavailable';
  pending = null;
  emit();
  try {
    const result = await event.prompt();
    const choice = result?.outcome ?? (await event.userChoice)?.outcome;
    return choice ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export function installInstructions(userAgent: string, touchPoints = 0): string {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) {
    return 'Open L.O.K in Safari, tap Share, then Add to Home Screen.';
  }
  if (/Android/.test(userAgent)) return 'Open your browser menu and choose Install app or Add to Home screen, if offered.';
  return 'In Chrome or Edge, open the browser menu and look for Install L.O.K, Install page as app, or a similar option. If not available, bookmark the website.';
}
