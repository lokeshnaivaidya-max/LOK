import { SAFE_RASTER_DATA_URL_REGEX } from '../security/validation';

const ALLOWED_RASTER_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB raw image limit before client downscaling

export function hasValidRasterMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

/**
 * Safely decodes and re-encodes a user-selected raster image locally in browser memory
 * as a clean 72x72 PNG Data URL. Rejects SVGs and mismatched file signatures before decoding.
 */
export async function processCustomLogoFile(file: File): Promise<string> {
  if (!ALLOWED_RASTER_MIME.has(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP image.');
  }
  if (file.size <= 0 || file.size > MAX_INPUT_BYTES) {
    throw new Error('Image file must be under 2 MB.');
  }

  const headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!hasValidRasterMagicBytes(headerBytes, file.type)) {
    throw new Error('Selected file header does not match a valid PNG, JPEG, or WebP image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image.'));
      el.src = objectUrl;
    });

    const size = 72;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable.');
    }

    // Center-fit preserving original aspect ratio inside square emblem
    const scale = Math.min(size / img.width, size / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const pngDataUrl = canvas.toDataURL('image/png');
    if (!SAFE_RASTER_DATA_URL_REGEX.test(pngDataUrl) || pngDataUrl.length > 60000) {
      throw new Error('Processed logo exceeds encrypted payload limit.');
    }
    return pngDataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
