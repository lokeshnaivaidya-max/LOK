import { z } from 'zod';
import { BRIDGE_KIND, LOK_ORIGIN, eligibleLogin, httpsOrigin } from '../../../extension/protocol.js';
import type { UserPreferences, VaultItem } from '../../types/vault';
import { vaultItemInputSchema } from '../security/validation';
import { buildUpdatedPasswordHistory } from '../vault/passwordHistory';

const req = z.discriminatedUnion('type', [
  z.object({ type: z.literal('list'), origin: z.string().max(2048) }).strict(),
  z.object({ type: z.literal('fill'), origin: z.string().max(2048), itemId: z.string().uuid(), mode: z.enum(['username', 'password']) }).strict(),
  z.object({ type: z.literal('lock') }).strict(),
  z.object({ type: z.literal('save'), origin: z.string().max(2048), itemId: z.string().uuid().nullable(), title: z.string().trim().min(1).max(140), username: z.string().trim().min(1).max(180), password: z.string().min(1).max(2000) }).strict(),
]);
export type BridgeRequest = z.infer<typeof req>;
export type BridgeReply = { ok: boolean; error?: string; items?: { id: string; title: string; username: string }[]; credential?: { username: string; password?: string; origin: string } };

export function makeExtensionLogin(input: Extract<BridgeRequest,{type:'save'}>, items: VaultItem[], prefs: UserPreferences, now = new Date().toISOString()): VaultItem {
  const origin = httpsOrigin(input.origin);
  if (!origin || origin !== input.origin) throw new Error('Invalid website.');
  const previous = input.itemId ? items.find(i => i.id === input.itemId && eligibleLogin(i, origin)) : undefined;
  if (input.itemId && !previous) throw new Error('Login no longer matches this website.');
  if (previous && (previous.title !== input.title || (previous.username || previous.email) !== input.username)) throw new Error('Edit account details in your vault; the companion updates passwords only.');
  if (!previous && items.some(i => eligibleLogin(i, origin) && (i.username || i.email).trim().toLowerCase() === input.username.toLowerCase())) {
    throw new Error('A matching account exists. Select Update instead.');
  }
  const data = vaultItemInputSchema.parse({
    title: input.title, type: previous?.type || 'login', category: previous?.category || 'personal',
    collectionId: previous?.collectionId || null, accountName: previous?.accountName || '',
    username: previous ? previous.username : input.username.includes('@') ? '' : input.username,
    email: previous ? previous.email : input.username.includes('@') ? input.username : '',
    password: input.password, websiteUrl: previous?.websiteUrl || origin, notes: previous?.notes || '',
    tags: previous?.tags || [], customFields: previous?.customFields || [],
  });
  return {
    ...previous, ...data, id: previous?.id || crypto.randomUUID(),
    favorite: previous?.favorite || false, trashedAt: null,
    createdAt: previous?.createdAt || now, updatedAt: now,
    passwordUpdatedAt: previous && previous.password === data.password ? previous.passwordUpdatedAt : now,
    revision: previous?.revision || 1,
    passwordHistory: buildUpdatedPasswordHistory({
      previousPassword: previous?.password, nextPassword: data.password, existingHistory: previous?.passwordHistory,
      enabled: prefs.passwordHistoryEnabled, limit: prefs.passwordHistoryLimit, changedAtIso: now,
    }),
  };
}

/** Only the official vault document participates. The extension content script
 * validates its Chrome sender, and uses a fresh MessageChannel for each request.
 * Same-origin scripts are in the vault's existing trust boundary. */
export function installVaultBridge(options: {
  isCurrent: () => boolean;
  verify: () => Promise<boolean>;
  getItems: () => VaultItem[];
  getPrefs: () => UserPreferences;
  save: (item: VaultItem) => Promise<void>;
  lock: () => void;
}) {
  if (window.location.origin !== LOK_ORIGIN || !/^\/vault\/?$|^\/settings\/?$/.test(window.location.pathname) || window.top !== window) return () => {};
  let closed = false;
  let saving = false;
  const seen = new Set<string>();
  const listener = (event: MessageEvent) => {
    if (closed || event.source !== window || event.origin !== LOK_ORIGIN || event.data?.kind !== BRIDGE_KIND ||
        !event.ports || event.ports.length !== 1 || !z.string().uuid().safeParse(event.data?.id).success) return;
    const port = event.ports[0];
    const reply = (result: BridgeReply) => { try { port.postMessage(result); } finally { port.close(); } };
    if (seen.has(event.data.id)) return reply({ok:false,error:'Duplicate request.'});
    seen.add(event.data.id);
    if (seen.size > 256) { const oldest = seen.values().next().value; if (oldest) seen.delete(oldest); }
    const parsed = req.safeParse(event.data.request);
    if (!parsed.success || !options.isCurrent()) return reply({ok:false,error:'Unlock and sync your vault first.'});
    const request = parsed.data;
    if (request.type === 'lock') { options.lock(); return reply({ok:true}); }
    const origin = httpsOrigin(request.origin);
    if (!origin || origin !== request.origin) return reply({ok:false,error:'Invalid target website.'});
    void (async () => {
      if (request.type === 'save' && saving) return reply({ok:false,error:'Another save is in progress.'});
      if (request.type === 'save') saving = true;
      try {
        if (!await options.verify() || closed || !options.isCurrent()) return reply({ok:false,error:'Vault session no longer verified.'});
        const items = options.getItems();
        if (request.type === 'list') return reply({ok:true,items:items.filter(i=>eligibleLogin(i,origin)).slice(0,100).map(i=>({id:i.id,title:i.title,username:i.username || i.email}))});
        if (request.type === 'fill') {
          const item = items.find(i=>i.id===request.itemId && eligibleLogin(i,origin));
          if (!item) return reply({ok:false,error:'Login no longer matches this website.'});
          const username = item.username || item.email;
          if (request.mode === 'username' && !username) return reply({ok:false,error:'No saved username.'});
          return reply({ok:true,credential:{username,origin,...(request.mode === 'password' ? {password:item.password} : {})}});
        }
        const item = makeExtensionLogin(request,items,options.getPrefs());
        await options.save(item);
        if (closed || !options.isCurrent()) return reply({ok:false,error:'Verify the result in your vault before retrying.'});
        return reply({ok:true});
      } catch {
        return reply({ok:false,error:'Operation could not be confirmed. Check the vault before retrying.'});
      } finally {
        if (request.type === 'save') saving = false;
      }
    })();
  };
  window.addEventListener('message',listener);
  return () => { closed = true; window.removeEventListener('message',listener); };
}
