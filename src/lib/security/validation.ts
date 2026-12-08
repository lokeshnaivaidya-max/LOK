import { z } from 'zod';

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export const passphraseSchema = z
  .string()
  .min(10, 'Vault passphrase must be at least 10 characters.')
  .max(256, 'Vault passphrase cannot exceed 256 characters.');

export const customFieldSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1, 'Field label is required').max(80),
  value: z.string().max(4000),
  sensitive: z.boolean(),
});

export const SAFE_RASTER_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export const vaultItemInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  type: z.enum([
    'login',
    'financial',
    'card',
    'developer',
    'wifi',
    'note',
    'license',
    'college',
    'gaming',
    'personal',
  ]),
  category: z.enum([
    'email',
    'social',
    'developer',
    'banking',
    'cards',
    'wifi',
    'api_keys',
    'college',
    'gaming',
    'notes',
    'personal',
  ]),
  collectionId: z.string().nullable(),
  brandId: z.string().trim().max(80).optional(),
  customLogoDataUrl: z
    .string()
    .max(60000, 'Custom logo image is too large (max 60 KB encoded).')
    .refine((val) => SAFE_RASTER_DATA_URL_REGEX.test(val), {
      message: 'Custom logo must be a raster PNG, JPEG, or WebP image.',
    })
    .optional(),
  accountName: z.string().max(180).default(''),
  username: z.string().max(180).default(''),
  email: z.string().max(240).default(''),
  password: z.string().max(2000).default(''),
  websiteUrl: z
    .string()
    .max(500)
    .default('')
    .refine((val) => !val.trim() || sanitizeExternalUrl(val) !== null, {
      message: 'Website URL must use a valid http:// or https:// address.',
    }),
  notes: z.string().max(12000).default(''),
  tags: z.array(z.string().trim().max(40)).max(20).default([]),
  customFields: z.array(customFieldSchema).max(30).default([]),
});

export function maskCardNumber(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `•••• •••• •••• ${digits.slice(-4)}`;
}

export function formatDomainHost(rawUrl: string): string {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
