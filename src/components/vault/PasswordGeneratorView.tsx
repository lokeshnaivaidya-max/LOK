import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, RefreshCw } from 'lucide-react';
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
  const [copied, setCopied] = useState(false);

  const strength = useMemo(() => estimatePasswordStrength(generated), [generated]);

  const regenerate = (nextOptions: PasswordGeneratorOptions = options) => {
    setOptions(nextOptions);
    setGenerated(generateSecret(nextOptions));
    setCopied(false);
  };

  const handleCopy = async () => {
    if (onCopySecret) {
      onCopySecret(generated, 'Generated credential');
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(generated);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const strengthColor =
    strength.score >= 4
      ? 'bg-[#6A8E68] dark:bg-[#B8C9B7]'
      : strength.score === 3
        ? 'bg-[#7F9E7D] dark:bg-[#9AB399]'
        : strength.score === 2
          ? 'bg-[#C49A45]'
          : 'bg-[#B94A48]';

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <div>
        <h2 className="font-serif text-3xl text-[#191919] dark:text-[#F4F4F0]">
          Password Generator
        </h2>
        <p className="mt-1 text-sm text-[#777B72] dark:text-[#A4AAA1]">
          Unbiased cryptographic randomness powered by Web Crypto{' '}
          <span className="font-mono text-xs">getRandomValues()</span>.
        </p>
      </div>

      {/* Mode selector */}
      <div className="inline-flex rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 bg-[#F5F3E9] dark:bg-[#141614] p-1">
        <button
          type="button"
          onClick={() => regenerate({ ...options, mode: 'password' })}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            options.mode === 'password'
              ? 'bg-[#191919] text-[#F5F3E9] dark:bg-[#B8C9B7] dark:text-[#101110]'
              : 'text-[#777B72] dark:text-[#A4AAA1]'
          }`}
        >
          Random Password
        </button>
        <button
          type="button"
          onClick={() => regenerate({ ...options, mode: 'passphrase' })}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            options.mode === 'passphrase'
              ? 'bg-[#191919] text-[#F5F3E9] dark:bg-[#B8C9B7] dark:text-[#101110]'
              : 'text-[#777B72] dark:text-[#A4AAA1]'
          }`}
        >
          Passphrase
        </button>
      </div>

      {/* Output display */}
      <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-5">
        <div className="flex items-start justify-between gap-4">
          <div
            data-testid="generated-secret-output"
            className="min-w-0 flex-1 break-all font-mono text-lg leading-relaxed text-[#191919] dark:text-[#F4F4F0] select-all"
          >
            {generated}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => regenerate()}
              aria-label="Regenerate password"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/8 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#191919] dark:bg-[#B8C9B7] px-3.5 py-2 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Strength meter */}
        <div className="mt-4 pt-4 border-t border-[#191919]/8 dark:border-[#F4F4F0]/8">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-[#191919] dark:text-[#F4F4F0]">
              {strength.label}
            </span>
            <span className="font-mono text-[#777B72] dark:text-[#A4AAA1] tabular-nums">
              ~{strength.entropyBits} bits entropy
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-1.5 rounded-full transition-colors ${
                  strength.score >= step
                    ? strengthColor
                    : 'bg-[#191919]/10 dark:bg-[#F4F4F0]/10'
                }`}
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-[#777B72] dark:text-[#A4AAA1]">{strength.guidance}</p>
        </div>
      </div>

      {/* Controls */}
      {options.mode === 'password' ? (
        <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <label htmlFor="pwd-length-slider" className="font-medium">
                Length
              </label>
              <span className="font-mono tabular-nums text-sm">{options.length} characters</span>
            </div>
            <input
              id="pwd-length-slider"
              type="range"
              min={8}
              max={64}
              value={options.length}
              onChange={(e) =>
                regenerate({ ...options, length: Number(e.target.value) })
              }
              className="w-full accent-[#191919] dark:accent-[#B8C9B7] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              { key: 'uppercase', label: 'Uppercase (A–Z)' },
              { key: 'lowercase', label: 'Lowercase (a–z)' },
              { key: 'numbers', label: 'Numbers (0–9)' },
              { key: 'symbols', label: 'Symbols (!@#$...)' },
              { key: 'excludeAmbiguous', label: 'Exclude ambiguous (0, O, 1, l, I)' },
            ].map((toggle) => {
              const checked = options[toggle.key as keyof PasswordGeneratorOptions] as boolean;
              return (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 px-3.5 py-2.5 cursor-pointer"
                >
                  <span>{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      regenerate({
                        ...options,
                        [toggle.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#191919] dark:accent-[#B8C9B7]"
                  />
                </label>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <label htmlFor="word-count-slider" className="font-medium">
                Word count
              </label>
              <span className="font-mono tabular-nums text-sm">{options.wordCount} words</span>
            </div>
            <input
              id="word-count-slider"
              type="range"
              min={3}
              max={10}
              value={options.wordCount}
              onChange={(e) =>
                regenerate({ ...options, wordCount: Number(e.target.value) })
              }
              className="w-full accent-[#191919] dark:accent-[#B8C9B7] cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">Separator</span>
            <div className="flex items-center gap-1.5">
              {(['-', '.', '_', ' '] as const).map((sep) => (
                <button
                  key={sep}
                  type="button"
                  onClick={() => regenerate({ ...options, separator: sep })}
                  className={`rounded-lg border px-3 py-1 font-mono text-xs cursor-pointer ${
                    options.separator === sep
                      ? 'border-[#191919] bg-[#191919] text-[#F5F3E9] dark:border-[#B8C9B7] dark:bg-[#B8C9B7] dark:text-[#101110]'
                      : 'border-[#191919]/15 dark:border-[#F4F4F0]/15'
                  }`}
                >
                  {sep === ' ' ? 'space' : sep}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="flex items-center justify-between rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 px-3.5 py-2.5 cursor-pointer">
              <span>Capitalize words</span>
              <input
                type="checkbox"
                checked={options.capitalizeWords}
                onChange={(e) =>
                  regenerate({ ...options, capitalizeWords: e.target.checked })
                }
                className="h-4 w-4 accent-[#191919] dark:accent-[#B8C9B7]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 px-3.5 py-2.5 cursor-pointer">
              <span>Include number</span>
              <input
                type="checkbox"
                checked={options.includeNumberInPassphrase}
                onChange={(e) =>
                  regenerate({
                    ...options,
                    includeNumberInPassphrase: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#191919] dark:accent-[#B8C9B7]"
              />
            </label>
          </div>
        </div>
      )}

      {onSaveToVault && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onSaveToVault(generated)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] px-4 py-2.5 text-sm font-medium hover:border-[#191919]/35 dark:hover:border-[#B8C9B7]/50 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Save directly to vault</span>
          </button>
        </div>
      )}
    </div>
  );
};
