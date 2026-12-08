'use client';

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface CompressedFileOutput {
  /** Pure Base64 string without data: prefix */
  base64: string;
  /** Full data URL (e.g. data:image/webp;base64,...) */
  dataUrl: string;
  mimeType: string;
  fileName: string;
  originalSize: number;
  compressedSize: number;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

/**
 * Automatically compresses raster images (JPG/PNG/WebP) in the browser using
 * the built-in HTML5 Canvas API before upload.
 * Non-image files (such as PDF) are passed through untouched.
 */
export async function compressFileForUpload(
  file: File,
  options: CompressImageOptions = {},
): Promise<CompressedFileOutput> {
  const originalSize = file.size;
  const isCompressibleImage =
    file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp';

  if (!isCompressibleImage || typeof document === 'undefined') {
    const dataUrl = await readBlobAsDataUrl(file);
    const base64 = dataUrl.includes(',') ? (dataUrl.split(',')[1] ?? '') : dataUrl;
    return {
      base64,
      dataUrl,
      mimeType: file.type || 'application/octet-stream',
      fileName: file.name,
      originalSize,
      compressedSize: originalSize,
    };
  }

  const maxWidth = options.maxWidth ?? 1600;
  const maxHeight = options.maxHeight ?? 1600;
  const quality = options.quality ?? 0.78;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (targetW > maxWidth || targetH > maxHeight) {
      const ratio = Math.min(maxWidth / targetW, maxHeight / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const compressedBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            canvas.toBlob((jpgBlob) => resolve(jpgBlob), 'image/jpeg', quality);
          }
        },
        'image/webp',
        quality,
      );
    });

    // Keep original if compression did not reduce size
    const finalBlob = compressedBlob && compressedBlob.size < originalSize ? compressedBlob : file;
    const dataUrl = await readBlobAsDataUrl(finalBlob);
    const base64 = dataUrl.includes(',') ? (dataUrl.split(',')[1] ?? '') : dataUrl;
    const outMime = finalBlob.type || file.type;
    const ext = outMime === 'image/webp' ? 'webp' : outMime === 'image/jpeg' ? 'jpg' : 'png';
    const baseWithoutExt = file.name.replace(/\.[^.]+$/, '');
    const fileName = finalBlob === file ? file.name : `${baseWithoutExt}.${ext}`;

    return {
      base64,
      dataUrl,
      mimeType: outMime,
      fileName,
      originalSize,
      compressedSize: finalBlob.size,
    };
  } catch {
    // Graceful fallback to original file
    const dataUrl = await readBlobAsDataUrl(file);
    const base64 = dataUrl.includes(',') ? (dataUrl.split(',')[1] ?? '') : dataUrl;
    return {
      base64,
      dataUrl,
      mimeType: file.type,
      fileName: file.name,
      originalSize,
      compressedSize: originalSize,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
