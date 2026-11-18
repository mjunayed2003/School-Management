export const MAX_DOCUMENT_SIZE = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

export const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];

export interface DocumentValidationResult {
  valid: boolean;
  error?: string | undefined;
  base64?: string | undefined;
  fileName?: string | undefined;
  fileSize?: number | undefined;
  mimeType?: string | undefined;
}

/**
 * Validates a document file against size, extension, MIME type, and magic bytes.
 * Rejects executables, SVG active content, and HTML scripts.
 */
export async function validateAndEncodeDocument(file: File): Promise<DocumentValidationResult> {
  // 1. File Size Verification
  if (file.size === 0) {
    return { valid: false, error: 'ফাইলটি ফাঁকা। অনুগ্রহ করে সঠিক ফাইল নির্বাচন করুন।' };
  }

  if (file.size > MAX_DOCUMENT_SIZE) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `ফাইলের আকার ৫ মেগাবাইট (5 MB) এর বেশি হতে পারবে না (বর্তমান আকার: ${sizeMb} MB)।`,
    };
  }

  // 2. Extension & MIME Check
  const fileName = file.name;
  const ext = ('.' + (fileName.split('.').pop() || '')).toLowerCase();

  // Explicitly reject dangerous active content formats
  if (ext === '.svg' || file.type === 'image/svg+xml') {
    return {
      valid: false,
      error: 'নিরাপত্তাজনিত কারণে SVG ফাইল সমর্থনযোগ্য নয়। অনুগ্রহ করে PDF, PNG বা JPG ফাইল আপলোড করুন।',
    };
  }

  if (['.exe', '.bat', '.sh', '.js', '.html', '.htm', '.php', '.zip', '.rar'].includes(ext)) {
    return {
      valid: false,
      error: 'এই ধরনের ফাইল আপলোড করা সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র PDF, PNG, JPG এবং WEBP গ্রহণযোগ্য।',
    };
  }

  if (!ALLOWED_EXTENSIONS.includes(ext) || !ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'শুধুমাত্র PDF, PNG, JPG এবং WEBP ফরম্যাটের ফাইল আপলোড করা যাবে।',
    };
  }

  // 3. Inspect Magic Bytes and Disallow Embedded Active Script Content
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // Check magic bytes
  let detectedType: string | null = null;

  // PDF (%PDF) -> 0x25, 0x50, 0x44, 0x46
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    detectedType = 'application/pdf';
  }
  // PNG -> 0x89, 0x50, 0x4E, 0x47
  else if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    detectedType = 'image/png';
  }
  // JPEG -> 0xFF, 0xD8, 0xFF
  else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedType = 'image/jpeg';
  }
  // WEBP -> RIFF....WEBP
  else if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    detectedType = 'image/webp';
  }

  if (!detectedType) {
    return {
      valid: false,
      error: 'ফাইলের অভ্যন্তরীণ গঠন অবৈধ। সঠিক ও অবিকৃত PDF, PNG বা JPG ফাইল আপলোড করুন।',
    };
  }

  // Check sample for script injection or HTML tags
  const textDecoder = new TextDecoder('utf-8', { fatal: false });
  const sampleText = textDecoder.decode(bytes.subarray(0, 1024)).toLowerCase();
  if (
    sampleText.includes('<script') ||
    sampleText.includes('<!doctype html') ||
    sampleText.includes('<svg') ||
    sampleText.includes('<?xml')
  ) {
    return {
      valid: false,
      error: 'নিরাপত্তা লঙ্ঘন: ফাইলে স্ক্রিপ্ট বা সক্রিয় কোড থাকার কারণে তা বাতিল করা হয়েছে।',
    };
  }

  // 4. Encode to Base64
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const base64 = btoa(binary);

  return {
    valid: true,
    base64,
    fileName,
    fileSize: file.size,
    mimeType: detectedType,
  };
}
