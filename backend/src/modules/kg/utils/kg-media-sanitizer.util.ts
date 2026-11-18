import crypto from 'node:crypto';
import { BadRequestException } from '@nestjs/common';

/**
 * Strips EXIF and GPS metadata segments from JPEG and PNG buffers.
 * For JPEG: strips APP1 (0xFFE1) - APP15 (0xFFEF) markers while retaining SOI, DQT, DHT, SOF, SOS.
 * For PNG: filters out ancillary chunks (eXIf, tEXt, zTXt, iTXt), retaining IHDR, PLTE, IDAT, IEND.
 */
export function stripExifAndGpsMetadata(buffer: Buffer, mimeType: string): Buffer {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('Empty media buffer');
  }

  // 1. JPEG Processing (Magic: 0xFFD8)
  if (
    mimeType === 'image/jpeg' ||
    mimeType === 'image/jpg' ||
    (buffer[0] === 0xff && buffer[1] === 0xd8)
  ) {
    return stripJpegMetadata(buffer);
  }

  // 2. PNG Processing (Magic: 0x89504E47)
  if (
    mimeType === 'image/png' ||
    (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47)
  ) {
    return stripPngMetadata(buffer);
  }

  // 3. WebP Processing (Magic: RIFF....WEBP)
  if (
    mimeType === 'image/webp' ||
    (buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP')
  ) {
    return stripWebpMetadata(buffer);
  }

  return buffer;
}

/**
 * Strips EXIF and XMP metadata chunks from WebP (RIFF) buffers.
 */
function stripWebpMetadata(buffer: Buffer): Buffer {
  if (
    buffer.length < 12 ||
    buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    return buffer;
  }

  const chunks: Buffer[] = [];
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const chunkHeader = buffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2); // WebP chunks are padded to even length
    const totalChunkBytes = 8 + paddedSize;

    if (offset + totalChunkBytes > buffer.length) {
      // Malformed or truncated chunk: keep remainder and stop
      chunks.push(buffer.subarray(offset));
      break;
    }

    // Filter out EXIF and XMP metadata chunks
    if (chunkHeader === 'EXIF' || chunkHeader === 'XMP ') {
      offset += totalChunkBytes;
      continue;
    }

    chunks.push(buffer.subarray(offset, offset + totalChunkBytes));
    offset += totalChunkBytes;
  }

  // Combine chunks with RIFF....WEBP header
  const payload = Buffer.concat(chunks);
  const newRiffHeader = Buffer.alloc(12);
  newRiffHeader.write('RIFF', 0, 4, 'ascii');
  newRiffHeader.writeUInt32LE(payload.length + 4, 4); // File size minus 8
  newRiffHeader.write('WEBP', 8, 4, 'ascii');

  const result = Buffer.concat([newRiffHeader, payload]);

  // If first chunk is VP8X (Extended WebP), update flags to un-set EXIF (bit 3) and XMP (bit 2)
  if (result.length >= 21 && result.subarray(12, 16).toString('ascii') === 'VP8X') {
    // Offset 20 contains the 1-byte feature flags in VP8X chunk
    let flags = result.readUInt8(20);
    flags = flags & ~0x08; // Clear EXIF flag
    flags = flags & ~0x04; // Clear XMP flag
    result.writeUInt8(flags, 20);
  }

  return result;
}

/**
 * Strips JPEG application metadata segments (0xFFE1 to 0xFFEF) including EXIF & GPS.
 */
function stripJpegMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return buffer; // not standard jpeg, return as is
  }

  const pieces: Buffer[] = [Buffer.from([0xff, 0xd8])];
  let offset = 2;

  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) {
      break;
    }

    const marker = buffer[offset + 1];
    if (marker === undefined) break;

    // Start of Scan (SOS) - following bytes are entropy-coded image data up to EOI
    if (marker === 0xda) {
      pieces.push(buffer.subarray(offset));
      break;
    }

    // End of Image (EOI)
    if (marker === 0xd9) {
      pieces.push(Buffer.from([0xff, 0xd9]));
      break;
    }

    // Standalone markers without length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      pieces.push(Buffer.from([0xff, marker]));
      offset += 2;
      continue;
    }

    if (offset + 4 > buffer.length) break;
    const length = buffer.readUInt16BE(offset + 2);
    if (offset + 2 + length > buffer.length) break;

    // APP1 (0xE1: Exif/GPS) through APP15 (0xEF) or COM (0xFE)
    const isMetadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isMetadata) {
      // Keep DQT (0xDB), DHT (0xC4), SOF (0xC0/C2), etc.
      pieces.push(buffer.subarray(offset, offset + 2 + length));
    }

    offset += 2 + length;
  }

  return Buffer.concat(pieces);
}

/**
 * Strips ancillary PNG chunks (eXIf, tEXt, zTXt, iTXt) while preserving critical chunks.
 */
function stripPngMetadata(buffer: Buffer): Buffer {
  const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_HEADER)) {
    return buffer;
  }

  const pieces: Buffer[] = [PNG_HEADER];
  let offset = 8;

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const chunkType = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const totalChunkLength = 12 + length; // 4 len + 4 type + data + 4 crc

    if (offset + totalChunkLength > buffer.length) break;

    // Exclude eXIf, tEXt, zTXt, iTXt, pHYs
    const isExifOrText = ['eXIf', 'tEXt', 'zTXt', 'iTXt'].includes(chunkType);
    if (!isExifOrText) {
      pieces.push(buffer.subarray(offset, offset + totalChunkLength));
    }

    offset += totalChunkLength;
  }

  return Buffer.concat(pieces);
}

/**
 * Malware scan hook: verifies file magic numbers and ensures no executable headers exist.
 */
export function scanMediaForMalware(
  buffer: Buffer,
  mimeType: string,
): { isClean: boolean; reason?: string } {
  if (buffer.length > 50 * 1024 * 1024) {
    return { isClean: false, reason: 'Media size exceeds 50MB ceiling' };
  }

  // Check for executable or script headers disguised as media
  const headerHex = buffer.subarray(0, 16).toString('hex');
  if (headerHex.startsWith('4d5a')) {
    // MZ DOS executable
    return { isClean: false, reason: 'Executable payload disguised as media' };
  }
  if (headerHex.startsWith('7f454c46')) {
    // ELF executable
    return { isClean: false, reason: 'Executable ELF payload detected' };
  }

  // Ensure content matches claimed MIME
  if (mimeType.startsWith('image/')) {
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
    const isPng =
      buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebP = buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isWebP) {
      return { isClean: false, reason: 'File content does not match allowed image signatures' };
    }
  }

  return { isClean: true };
}

/**
 * Generates an HMAC-signed, time-limited URL for secure private media retrieval.
 */
export function generateSignedMediaUrl(
  secret: string,
  tenantId: string,
  mediaItemId: string,
  ttlSeconds: number = 900, // 15 minutes
): { signedUrl: string; expiresAt: string } {
  const expiresAtEpoch = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payloadToSign = `${tenantId}:${mediaItemId}:${expiresAtEpoch}`;
  const signature = crypto.createHmac('sha256', secret).update(payloadToSign).digest('hex');

  const signedUrl = `/api/v1/kg/media/${mediaItemId}/stream?exp=${expiresAtEpoch}&sig=${signature}`;
  const expiresAt = new Date(expiresAtEpoch * 1000).toISOString();

  return { signedUrl, expiresAt };
}

/**
 * Validates a signed media URL's signature and expiration in constant-time.
 */
export function verifySignedMediaUrl(
  secret: string,
  tenantId: string,
  mediaItemId: string,
  expiresAtEpochStr: string,
  signature: string,
): boolean {
  if (!signature || !expiresAtEpochStr) return false;

  const expiresAtEpoch = Number.parseInt(expiresAtEpochStr, 10);
  if (Number.isNaN(expiresAtEpoch)) return false;

  if (Math.floor(Date.now() / 1000) > expiresAtEpoch) {
    return false; // Expired
  }

  const expectedPayload = `${tenantId}:${mediaItemId}:${expiresAtEpoch}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(expectedPayload).digest('hex');

  const sigBuffer = Buffer.from(signature, 'hex');
  const expectedSigBuffer = Buffer.from(expectedSig, 'hex');

  if (sigBuffer.length !== expectedSigBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuffer, expectedSigBuffer);
}
