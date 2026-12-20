import { VaultArt } from './VaultArt';
import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, RefreshCw } from 'lucide-react';
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimatePasswordStrength,
  generateSecret,
  type PasswordGeneratorOptions,
} from '../../lib/crypto/passwordGenerator';

interface PasswordGeneratorViewProps {
  onSaveToVault?: (generatedPassword: string) => void;
  onCopySecret?: (value: string, label: string) => void;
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

  const strength = useMemo(() => estimatePasswordStrength(generated), [generated]);

  const regenerate = (nextOptions: PasswordGeneratorOptions = options) => {
    setOptions(nextOptions);
    setGenerated(generateSecret(nextOptions));
    setCopied(false);
  };

  const handleCopy = async () => {
    if (onCopySecret) {
      onCopySecret(generated, 'Generated password');
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(generated);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="lok-tool h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121214] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="space-y-2">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
            TOOLS
          </p>
          <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#171D30] dark:text-[#F4F4F5]">
            Generator
          </h1>
        </div>

        {/* Mode switch */}
        <div className="flex items-center gap-6 border-b border-[#171D30]/12 dark:border-white/14">
          <button
            type="button"
            onClick={() => regenerate({ ...options, mode: 'password' })}
            className={`pb-2.5 text-xs -mb-px transition-colors cursor-pointer ${
              options.mode === 'password'
                ? 'border-b-2 border-[#18213B] dark:border-[#8FA6FF] font-medium text-[#171D30] dark:text-[#F4F4F5]'
                : 'text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5]'
            }`}
          >
            Random password
          </button>
          <button
            type="button"
            onClick={() => regenerate({ ...options, mode: 'passphrase' })}
            className={`pb-2.5 text-xs -mb-px transition-colors cursor-pointer ${
              options.mode === 'passphrase'
                ? 'border-b-2 border-[#18213B] dark:border-[#8FA6FF] font-medium text-[#171D30] dark:text-[#F4F4F5]'
                : 'text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5]'
            }`}
          >
            Passphrase
          </button>
        </div>

        {/* Underline Generated Secret Display */}
        <div className="lok-secret space-y-2">
          <VaultArt compact />
          <div className="text-[11px] font-medium text-[#5E657A] dark:text-[#A1A1AA]">
            Your generated {options.mode === 'password' ? 'password' : 'passphrase'}
          </div>
          <div className="flex items-center justify-between gap-4 border-b border-[#171D30]/20 dark:border-white/20 pb-3">
            <div
              data-testid="generated-secret-output"
              className="min-w-0 flex-1 break-all font-mono text-lg sm:text-xl tracking-tight text-[#171D30] dark:text-[#F4F4F5] select-all"
            >
              {revealed ? generated : '•'.repeat(Math.min(generated.length, 28))}
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
              >
                {revealed ? 'Hide' : 'Show'}
              </button>
              <button
                type="button"
                onClick={() => regenerate()}
                aria-label="Regenerate secret"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#304DA8] dark:text-[#8FA6FF] hover:bg-[#DEE3FF]/60 dark:hover:bg-[#1A2033] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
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
                <label htmlFor="pwd-length-slider" className="font-medium text-[#171D30] dark:text-[#F4F4F5]">
                  Length
                </label>
                <span className="font-mono text-sm font-medium text-[#171D30] dark:text-[#F4F4F5] tabular-nums">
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
                    className="inline-flex items-center gap-2 text-xs text-[#171D30] dark:text-[#F4F4F5] cursor-pointer"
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
                      className="h-3.5 w-3.5 accent-[#304DA8]"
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
                <label htmlFor="word-count-slider" className="font-medium text-[#171D30] dark:text-[#F4F4F5]">
                  Word count
                </label>
                <span className="font-mono text-sm font-medium text-[#171D30] dark:text-[#F4F4F5] tabular-nums">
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

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#171D30]/10 dark:border-white/12 pb-4">
              <span className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5]">Separator</span>
              <div className="flex items-center gap-2">
                {(['-', '.', '_', ' '] as const).map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    onClick={() => regenerate({ ...options, separator: sep })}
                    className={`rounded px-2.5 py-1 font-mono text-xs cursor-pointer ${
                      options.separator === sep
                        ? 'bg-[#DEE3FF] dark:bg-[#131620] text-[#171D30] dark:text-[#F4F4F5] font-medium'
                        : 'text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5]'
                    }`}
                  >
                    {sep === ' ' ? 'space' : sep}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-xs text-[#171D30] dark:text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.capitalizeWords}
                  onChange={(e) => regenerate({ ...options, capitalizeWords: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#304DA8]"
                />
                <span>Capitalize words</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#171D30] dark:text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.includeNumberInPassphrase}
                  onChange={(e) =>
                    regenerate({
                      ...options,
                      includeNumberInPassphrase: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 accent-[#304DA8]"
                />
                <span>Include number</span>
              </label>
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#171D30]/10 dark:border-white/12 pt-5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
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
              className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-2.5 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors cursor-pointer"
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
