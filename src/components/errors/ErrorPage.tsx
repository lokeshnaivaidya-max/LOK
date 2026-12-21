import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, RefreshCw } from 'lucide-react';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { InterruptedPathSVG, MissingPageSketchSVG } from '../landing/SketchIllustrations';

export type ErrorVariant =
  | 'not_found'
  | 'forbidden'
  | 'application'
  | 'offline'
  | 'auth_failure'
  | 'sync_failure';

interface ErrorViewProps {
  variant: ErrorVariant;
  detailMessage?: string;
  isAuthenticated?: boolean;
  onNavigate?: (to: string, replace?: boolean) => void;
  onRetry?: () => void;
}

const ERROR_COPY: Record<
  ErrorVariant,
  {
    code: string;
    kicker: string;
    title: string;
    description: string;
    bg: string;
  }
> = {
  not_found: {
    code: '404',
    kicker: 'PAGE NOT FOUND',
    title: 'This page wandered off the notebook.',
    description:
      'The address you requested does not match a known LOK page. Your encrypted vault and account data remain untouched.',
    bg: 'bg-[#FFFFFF] dark:bg-[#050505]',
  },
  forbidden: {
    code: '403',
    kicker: 'ACCESS DENIED',
    title: 'This section is closed to this session.',
    description:
      'You do not have permission to view this resource. Sign in with the owning Google or GitHub account to continue.',
    bg: 'bg-[#EAEAEA] dark:bg-[#171717]',
  },
  application: {
    code: 'ERR',
    kicker: 'APPLICATION ERROR',
    title: 'Something interrupted this view.',
    description:
      'An unexpected interface error occurred. No vault secrets or encryption keys were transmitted or exposed. Reload or return home to continue.',
    bg: 'bg-[#FFFFFF] dark:bg-[#050505]',
  },
  offline: {
    code: 'OFFLINE',
    kicker: 'NETWORK UNAVAILABLE',
    title: 'Your connection stepped away.',
    description:
      'LOK cannot reach the network right now. Encrypted cloud synchronization will resume once internet connectivity returns.',
    bg: 'bg-[#EAEAEA] dark:bg-[#151515]',
  },
  auth_failure: {
    code: 'AUTH',
    kicker: 'AUTHENTICATION INTERRUPTED',
    title: 'Sign-in could not be completed.',
    description:
      'Sign-in verification did not finish cleanly. Return to sign in with Google or GitHub to try again.',
    bg: 'bg-[#EAEAEA] dark:bg-[#171717]',
  },
  sync_failure: {
    code: 'SYNC',
    kicker: 'VAULT SYNC INTERRUPTED',
    title: 'Could not reach encrypted cloud storage.',
    description:
      'Your local device could not verify the latest encrypted state. Retry synchronization or return to the vault workspace.',
    bg: 'bg-[#EAEAEA] dark:bg-[#151515]',
  },
};

export const ErrorView: React.FC<ErrorViewProps> = ({
  variant,
  detailMessage,
  isAuthenticated = false,
  onNavigate,
  onRetry,
}) => {
  const reduce = useReducedMotion();
  const copy = ERROR_COPY[variant];

  const goHome = () => {
    if (onNavigate) onNavigate('/', false);
    else if (typeof window !== 'undefined') window.location.assign('/');
  };

  const goVault = () => {
    const dest = isAuthenticated ? '/vault' : '/auth';
    if (onNavigate) onNavigate(dest, false);
    else if (typeof window !== 'undefined') window.location.assign(dest);
  };

  return (
    <div className={`min-h-screen ${copy.bg} text-[#090909] dark:text-[#FFFFFF] flex flex-col justify-between`}>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6 lg:px-8">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            goHome();
          }}
          aria-label="LOK home"
          className="cursor-pointer"
        >
          <LokBrandLogo size="sm" surface="light" />
        </a>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <ThemeToggle monochrome />
          <a
            href={isAuthenticated ? '/vault' : '/auth'}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              goVault();
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] px-3 py-2 text-xs font-semibold text-white hover:bg-[#333333] dark:bg-white dark:text-[#090909] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{isAuthenticated ? 'Open vault' : 'Sign in'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-6 py-12 lg:px-8 my-auto">
        {variant === 'not_found' ? (
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-5"
            >
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                {copy.kicker}
              </p>
              <div className="font-serif text-[5.5rem] sm:text-[7.5rem] leading-[0.82] tracking-[-0.04em] text-[#000000] dark:text-[#FFFFFF]">
                404
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl leading-[1.06] text-[#090909] dark:text-[#FFFFFF]">
                {copy.title}
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                {copy.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="/"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    goHome();
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Return home</span>
                </a>
                <a
                  href={isAuthenticated ? '/vault' : '/auth'}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    goVault();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                >
                  <span>{isAuthenticated ? 'Return to vault' : 'Open your vault'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </motion.div>

            <div className="lg:col-span-6 flex justify-center">
              <MissingPageSketchSVG className="grayscale w-full max-w-[360px] h-auto" />
            </div>
          </div>
        ) : (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-xl space-y-6"
          >
            <InterruptedPathSVG className="grayscale w-64 h-auto" />

            <div className="space-y-3">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                {copy.code} · {copy.kicker}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl leading-[1.02] text-[#090909] dark:text-[#FFFFFF]">
                {copy.title}
              </h1>
              <p className="text-sm leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                {detailMessage || copy.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={variant === 'auth_failure' ? () => onNavigate?.('/auth', true) : goHome}
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  onRetry
                    ? 'border border-[#090909]/15 dark:border-white/16 text-[#090909] dark:text-[#FFFFFF] hover:bg-white/60 dark:hover:bg-white/10'
                    : 'bg-[#090909] dark:bg-[#FFFFFF] text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA]'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{variant === 'auth_failure' ? 'Return to sign in' : 'Return home'}</span>
              </button>
              <button
                type="button"
                onClick={goVault}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
              >
                <span>{isAuthenticated ? 'Return to vault' : 'Open vault'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </main>

      <div className="mx-auto flex w-full max-w-6xl items-center justify-between border-t border-[#090909]/10 dark:border-white/12 px-6 py-5 text-[11px] text-[#535353] dark:text-[#BBBBBB] lg:px-8">
        <span>Lock. Organize. Keep.</span>
        <a
          href="mailto:lokvaultsafe@gmail.com"
          className="font-mono hover:text-[#090909] dark:hover:text-[#FFFFFF] transition-colors"
        >
          lokvaultsafe@gmail.com
        </a>
      </div>
    </div>
  );
};

interface LokErrorBoundaryState {
  hasError: boolean;
}

export class LokErrorBoundary extends React.Component<
  { children: React.ReactNode },
  LokErrorBoundaryState
> {
  state: LokErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): LokErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorView
          variant="application"
          onRetry={() => {
            this.setState({ hasError: false });
            window.location.reload();
          }}
        />
      );
    }
    return this.props.children;
  }
}
