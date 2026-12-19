export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

const ACCEPTED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_RAW_FILE_BYTES = 18 * 1024 * 1024;
const MAX_DIMENSION = 2000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image preview could not be decoded.'));
    img.src = src;
  });
}

function inferMimeType(file: File): string {
  if (file.type && ACCEPTED_TYPES.has(file.type.toLowerCase())) {
    return file.type.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function preparePackageImage(file: File): Promise<PreparedImage> {
  const mimeType = inferMimeType(file);
  if (!ACCEPTED_TYPES.has(mimeType)) {
    throw new Error('Please choose a JPG, PNG, WebP, or HEIC photo.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('This photo is larger than 18 MB. Please select a smaller image.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const rawBase64 = rawDataUrl.split(',')[1] ?? '';

  try {
    const img = await loadImage(rawDataUrl);
    const {naturalWidth, naturalHeight} = img;
    const longestSide = Math.max(naturalWidth, naturalHeight);

    const needsResize = longestSide > MAX_DIMENSION;
    const shouldCompress = needsResize || file.size > 2.5 * 1024 * 1024;

    if (!shouldCompress) {
      return {
        dataUrl: rawDataUrl,
        base64: rawBase64,
        mimeType,
        fileName: file.name,
        sizeBytes: file.size,
        width: naturalWidth,
        height: naturalHeight,
      };
    }

    const scale = needsResize ? MAX_DIMENSION / longestSide : 1;
    const targetW = Math.round(naturalWidth * scale);
    const targetH = Math.round(naturalHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable.');
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const compressedUrl = canvas.toDataURL('image/jpeg', 0.9);
    const compressedBase64 = compressedUrl.split(',')[1] ?? '';
    const approxBytes = Math.round((compressedBase64.length * 3) / 4);

    return {
      dataUrl: compressedUrl,
      base64: compressedBase64,
      mimeType: 'image/jpeg',
      fileName: file.name,
      sizeBytes: approxBytes,
      width: targetW,
      height: targetH,
    };
  } catch {
    return {
      dataUrl: rawDataUrl,
      base64: rawBase64,
      mimeType,
      fileName: file.name,
      sizeBytes: file.size,
    };
  }
}
