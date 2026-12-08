import { SAFE_RASTER_DATA_URL_REGEX } from '../security/validation';

const ALLOWED_RASTER_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB raw image limit before client downscaling

/**
 * Safely decodes and re-encodes a user-selected raster image locally in browser memory
 * as a clean 72x72 PNG Data URL. Rejects SVGs to prevent script execution vectors.
 */
export async function processCustomLogoFile(file: File): Promise<string> {
  if (!ALLOWED_RASTER_MIME.has(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP image.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Image file must be under 2 MB.');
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
