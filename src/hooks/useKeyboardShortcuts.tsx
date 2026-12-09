import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import {
  SHORTCUT_DEFINITIONS,
  detectShortcutPlatform,
  isEditableTarget,
  matchShortcutAction,
  type ShortcutActionId,
  type ShortcutPlatform,
} from '../lib/keyboard/shortcuts';

interface EscapeLayerEntry {
  id: string;
  priority: number;
  order: number;
  onClose: () => void;
}

interface FormSubmitRegistration {
  id: string;
  onSubmit: () => void;
}

export interface VaultShortcutHandlers {
  onOpenSearch?: () => void;
  onNewCredential?: () => void;
  onLockVault?: () => void;
  onOpenGenerator?: () => void;
  onOpenFavorites?: () => void;
  onOpenSecurityCenter?: () => void;
  onSyncVault?: () => void;
}

interface KeyboardShortcutContextValue {
  platform: ShortcutPlatform;
  registerEscapeLayer: (
    id: string,
    priority: number,
    onClose: () => void
  ) => () => void;
  registerFormHandler: (id: string, onSubmit: () => void) => () => void;
  registerVaultHandlers: (
    isUnlocked: boolean,
    handlers: VaultShortcutHandlers
  ) => () => void;
}

const KeyboardShortcutContext = createContext<KeyboardShortcutContextValue | null>(null);

interface KeyboardShortcutProviderProps {
  children: React.ReactNode;
  onToggleTheme: () => void;
  onToggleHelp: () => void;
}

export const KeyboardShortcutProvider: React.FC<KeyboardShortcutProviderProps> = ({
  children,
  onToggleTheme,
  onToggleHelp,
}) => {
  const platform = useMemo(() => detectShortcutPlatform(), []);
  const escapeLayersRef = useRef<EscapeLayerEntry[]>([]);
  const orderCounterRef = useRef(0);
  const formHandlersRef = useRef<FormSubmitRegistration[]>([]);
  const vaultStateRef = useRef<{
    isUnlocked: boolean;
    handlers: VaultShortcutHandlers;
  }>({ isUnlocked: false, handlers: {} });

  const onToggleThemeRef = useRef(onToggleTheme);
  const onToggleHelpRef = useRef(onToggleHelp);
  onToggleThemeRef.current = onToggleTheme;
  onToggleHelpRef.current = onToggleHelp;

  const registerEscapeLayer = useCallback(
    (id: string, priority: number, onClose: () => void) => {
      const entry: EscapeLayerEntry = {
        id,
        priority,
        order: ++orderCounterRef.current,
        onClose,
      };
      escapeLayersRef.current = [
        ...escapeLayersRef.current.filter((l) => l.id !== id),
        entry,
      ];
      return () => {
        escapeLayersRef.current = escapeLayersRef.current.filter((l) => l.id !== id);
      };
    },
    []
  );

  const registerFormHandler = useCallback((id: string, onSubmit: () => void) => {
    formHandlersRef.current = [
      ...formHandlersRef.current.filter((h) => h.id !== id),
      { id, onSubmit },
    ];
    return () => {
      formHandlersRef.current = formHandlersRef.current.filter((h) => h.id !== id);
    };
  }, []);

  const registerVaultHandlers = useCallback(
    (isUnlocked: boolean, handlers: VaultShortcutHandlers) => {
      vaultStateRef.current = { isUnlocked, handlers };
      return () => {
        vaultStateRef.current = { isUnlocked: false, handlers: {} };
      };
    },
    []
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      const action: ShortcutActionId | null = matchShortcutAction(e, platform);
      if (!action) return;

      const def = SHORTCUT_DEFINITIONS.find((d) => d.id === action);
      if (!def) return;

      // Always preserve native browser refresh shortcut
      if (action === 'browser_refresh') return;

      // Respect focused editable elements unless shortcut is explicitly allowed
      if (!def.allowInEditable && isEditableTarget(e.target)) {
        return;
      }

      if (action === 'close_overlay') {
        if (escapeLayersRef.current.length === 0) return;
        const sorted = [...escapeLayersRef.current].sort((a, b) =>
          b.priority !== a.priority ? b.priority - a.priority : b.order - a.order
        );
        const top = sorted[0];
        if (!top) return;
        e.preventDefault();
        e.stopPropagation();
        top.onClose();
        return;
      }

      if (action === 'toggle_theme') {
        e.preventDefault();
        onToggleThemeRef.current();
        return;
      }

      if (action === 'open_help') {
        e.preventDefault();
        onToggleHelpRef.current();
        return;
      }

      // Require unlocked vault for all sensitive vault and form actions
      const { isUnlocked, handlers } = vaultStateRef.current;
      if (!isUnlocked) return;

      if (action === 'save_form' || action === 'submit_form') {
        const activeForm = formHandlersRef.current[formHandlersRef.current.length - 1];
        if (!activeForm) return;
        e.preventDefault();
        activeForm.onSubmit();
        return;
      }

      if (action === 'open_search' && handlers.onOpenSearch) {
        e.preventDefault();
        handlers.onOpenSearch();
        return;
      }
      if (action === 'new_credential' && handlers.onNewCredential) {
        e.preventDefault();
        handlers.onNewCredential();
        return;
      }
      if (action === 'lock_vault' && handlers.onLockVault) {
        e.preventDefault();
        handlers.onLockVault();
        return;
      }
      if (action === 'open_generator' && handlers.onOpenGenerator) {
        e.preventDefault();
        handlers.onOpenGenerator();
        return;
      }
      if (action === 'open_favorites' && handlers.onOpenFavorites) {
        e.preventDefault();
        handlers.onOpenFavorites();
        return;
      }
      if (action === 'open_security_center' && handlers.onOpenSecurityCenter) {
        e.preventDefault();
        handlers.onOpenSecurityCenter();
        return;
      }
      if (action === 'sync_vault' && handlers.onSyncVault) {
        // Deliberately do not call e.preventDefault() on Ctrl/Cmd+Shift+R
        handlers.onSyncVault();
        return;
      }
      if (action === 'sync_vault_alt' && handlers.onSyncVault) {
        e.preventDefault();
        handlers.onSyncVault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [platform]);

  const value = useMemo<KeyboardShortcutContextValue>(
    () => ({
      platform,
      registerEscapeLayer,
      registerFormHandler,
      registerVaultHandlers,
    }),
    [platform, registerEscapeLayer, registerFormHandler, registerVaultHandlers]
  );

  return (
    <KeyboardShortcutContext.Provider value={value}>
      {children}
    </KeyboardShortcutContext.Provider>
  );
};

export function useShortcutPlatform(): ShortcutPlatform {
  const ctx = useContext(KeyboardShortcutContext);
  return ctx?.platform ?? detectShortcutPlatform();
}

export function useEscapeLayer(
  id: string,
  active: boolean,
  priority: number,
  onClose: () => void,
  options?: { restoreFocus?: boolean }
) {
  const ctx = useContext(KeyboardShortcutContext);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasActiveRef = useRef(false);
  const restoreFocus = options?.restoreFocus ?? true;

  useEffect(() => {
    if (active && !wasActiveRef.current && typeof document !== 'undefined') {
      const current = document.activeElement;
      previousFocusRef.current = current instanceof HTMLElement ? current : null;
    }

    if (!active && wasActiveRef.current && restoreFocus) {
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        requestAnimationFrame(() => {
          target.focus({ preventScroll: true });
        });
      }
    }
    wasActiveRef.current = active;
  }, [active, restoreFocus]);

  useEffect(() => {
    if (!active || !ctx) return;
    return ctx.registerEscapeLayer(id, priority, () => onCloseRef.current());
  }, [active, ctx, id, priority]);
}

export function useFormSubmitShortcut(
  id: string,
  active: boolean,
  onSubmit: () => void
) {
  const ctx = useContext(KeyboardShortcutContext);
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;

  useEffect(() => {
    if (!active || !ctx) return;
    return ctx.registerFormHandler(id, () => onSubmitRef.current());
  }, [active, ctx, id]);
}

export function useVaultShortcuts(
  isUnlocked: boolean,
  handlers: VaultShortcutHandlers
) {
  const ctx = useContext(KeyboardShortcutContext);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!ctx) return;
    return ctx.registerVaultHandlers(isUnlocked, {
      onOpenSearch: () => handlersRef.current.onOpenSearch?.(),
      onNewCredential: () => handlersRef.current.onNewCredential?.(),
      onLockVault: () => handlersRef.current.onLockVault?.(),
      onOpenGenerator: () => handlersRef.current.onOpenGenerator?.(),
      onOpenFavorites: () => handlersRef.current.onOpenFavorites?.(),
      onOpenSecurityCenter: () => handlersRef.current.onOpenSecurityCenter?.(),
      onSyncVault: () => handlersRef.current.onSyncVault?.(),
    });
  }, [ctx, isUnlocked]);
}
