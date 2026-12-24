import { VaultArt } from './VaultArt';
import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, RefreshCw } from 'lucide-react';
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimatePasswordStrength,
  estimateGeneratedPassphraseStrength,
  generateSecret,
  type PasswordGeneratorOptions,
} from '../../lib/crypto/passwordGenerator';

interface PasswordGeneratorViewProps {
  onSaveToVault?: (generatedPassword: string) => void;
  onCopySecret?: (value: string, label: string) => void | boolean | Promise<void | boolean>;
}

export const PasswordGeneratorView: React.FC<PasswordGeneratorViewProps> = ({
  onSaveToVault,
  onCopySecret,
}) => {
  const [options, setOptions] = useState<PasswordGeneratorOptions>(DEFAULT_GENERATOR_OPTIONS);
  const [generated, setGenerated] = useState<string>(() =>
    generateSecret(DEFAULT_GENERATOR_OPTIONS)
  );
  const [revealed, setRevealed] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const strength = useMemo(() => options.mode === 'passphrase' ? estimateGeneratedPassphraseStrength(options) : estimatePasswordStrength(generated), [generated, options]);

  const regenerate = (nextOptions: PasswordGeneratorOptions = options) => {
    setOptions(nextOptions);
    setGenerated(generateSecret(nextOptions));
    setCopied(false);
    setCopyError(false);
  };

  const handleCopy = async () => {
    try {
      if (onCopySecret) {
        if (await onCopySecret(generated, 'Generated password') === false) throw new Error('Copy failed');
      } else {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(generated);
      }
      setCopyError(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  };

  return (
    <div className="lok-tool h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121212] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="space-y-2">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
            TOOLS
          </p>
          <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#090909] dark:text-[#FFFFFF]">
            Generator
          </h1>
        </div>

        {/* Mode switch */}
        <div className="flex items-center gap-6 border-b border-[#090909]/12 dark:border-white/14">
          <button
            type="button"
            onClick={() => regenerate({ ...options, mode: 'password' })}
            className={`pb-2.5 text-xs -mb-px transition-colors cursor-pointer ${
              options.mode === 'password'
                ? 'border-b-2 border-[#090909] dark:border-[#DDDDDD] font-medium text-[#090909] dark:text-[#FFFFFF]'
                : 'text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF]'
            }`}
          >
            Random password
          </button>
          <button
            type="button"
            onClick={() => regenerate({ ...options, mode: 'passphrase' })}
            className={`pb-2.5 text-xs -mb-px transition-colors cursor-pointer ${
              options.mode === 'passphrase'
                ? 'border-b-2 border-[#090909] dark:border-[#DDDDDD] font-medium text-[#090909] dark:text-[#FFFFFF]'
                : 'text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF]'
            }`}
          >
            Passphrase
          </button>
        </div>

        {/* Underline Generated Secret Display */}
        <div className="lok-secret space-y-2">
          <VaultArt compact />
          <div className="text-[11px] font-medium text-[#535353] dark:text-[#BBBBBB]">
            Your generated {options.mode === 'password' ? 'password' : 'passphrase'}
          </div>
          <div className="flex items-center justify-between gap-4 border-b border-[#090909]/20 dark:border-white/20 pb-3">
            <div
              data-testid="generated-secret-output"
              className="min-w-0 flex-1 break-all font-mono text-lg sm:text-xl tracking-tight text-[#090909] dark:text-[#FFFFFF] select-all"
            >
              {revealed ? generated : '•'.repeat(Math.min(generated.length, 28))}
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
              >
                {revealed ? 'Hide' : 'Show'}
              </button>
              <button
                type="button"
                onClick={() => regenerate()}
                aria-label="Regenerate secret"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#333333] dark:text-[#DDDDDD] hover:bg-[#EAEAEA]/60 dark:hover:bg-[#202020] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#535353] dark:text-[#BBBBBB]">
            <span>
              {strength.label} · {strength.guidance}
            </span>
          </div>
        </div>

        {/* Controls */}
        {options.mode === 'password' ? (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="pwd-length-slider" className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                  Length
                </label>
                <span className="font-mono text-sm font-medium text-[#090909] dark:text-[#FFFFFF] tabular-nums">
                  {options.length}
                </span>
              </div>
              <input
                id="pwd-length-slider"
                type="range"
                min={8}
                max={64}
                value={options.length}
                onChange={(e) => regenerate({ ...options, length: Number(e.target.value) })}
                className="lok-range"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
              {[
                { key: 'uppercase', label: 'Uppercase' },
                { key: 'lowercase', label: 'Lowercase' },
                { key: 'numbers', label: 'Numbers' },
                { key: 'symbols', label: 'Symbols' },
                { key: 'excludeAmbiguous', label: 'Exclude ambiguous' },
              ].map((toggle) => {
                const checked = options[toggle.key as keyof PasswordGeneratorOptions] as boolean;
                return (
                  <label
                    key={toggle.key}
                    className="inline-flex items-center gap-2 text-xs text-[#090909] dark:text-[#FFFFFF] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        regenerate({
                          ...options,
                          [toggle.key]: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 accent-[#333333] dark:accent-[#FFFFFF]"
                    />
                    <span>{toggle.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="word-count-slider" className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                  Word count
                </label>
                <span className="font-mono text-sm font-medium text-[#090909] dark:text-[#FFFFFF] tabular-nums">
                  {options.wordCount}
                </span>
              </div>
              <input
                id="word-count-slider"
                type="range"
                min={3}
                max={10}
                value={options.wordCount}
                onChange={(e) => regenerate({ ...options, wordCount: Number(e.target.value) })}
                className="lok-range"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#090909]/10 dark:border-white/12 pb-4">
              <span className="text-xs font-medium text-[#090909] dark:text-[#FFFFFF]">Separator</span>
              <div className="flex items-center gap-2">
                {(['-', '.', '_', ' '] as const).map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    onClick={() => regenerate({ ...options, separator: sep })}
                    className={`rounded px-2.5 py-1 font-mono text-xs cursor-pointer ${
                      options.separator === sep
                        ? 'bg-[#EAEAEA] dark:bg-[#171717] text-[#090909] dark:text-[#FFFFFF] font-medium'
                        : 'text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    {sep === ' ' ? 'space' : sep}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-xs text-[#090909] dark:text-[#FFFFFF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.capitalizeWords}
                  onChange={(e) => regenerate({ ...options, capitalizeWords: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#333333] dark:accent-[#FFFFFF]"
                />
                <span>Capitalize words</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#090909] dark:text-[#FFFFFF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.includeNumberInPassphrase}
                  onChange={(e) =>
                    regenerate({
                      ...options,
                      includeNumberInPassphrase: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 accent-[#333333] dark:accent-[#FFFFFF]"
                />
                <span>Include number</span>
              </label>
            </div>
          </div>
        )}

        {copyError && <p role="alert" className="text-sm">Clipboard unavailable. Select and copy the displayed text manually.</p>}
        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#090909]/10 dark:border-white/12 pt-5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Password copied</span>
              </>
            ) : (
              <span>Copy password</span>
            )}
          </button>

          {onSaveToVault && (
            <button
              type="button"
              onClick={() => onSaveToVault(generated)}
              className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer"
            >
              <span>Save to vault</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
