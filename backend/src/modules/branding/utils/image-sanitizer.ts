import { BadRequestException } from '@nestjs/common';
import crypto from 'node:crypto';
import sharp from 'sharp';

export type AllowedImageType = 'png' | 'jpeg' | 'webp';

export interface ImageValidationResult {
  detectedType: AllowedImageType;
  sanitizedBuffer: Buffer;
  mimeType: string;
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_FAVICON_BYTES = 512 * 1024; // 512KB

/**
 * Validates file buffer by content (magic bytes), rejecting scripts, SVGs, and spoofed files.
 */
export function detectMagicBytes(buffer: Buffer): AllowedImageType {
  if (!buffer || buffer.length < 8) {
    throw new BadRequestException('Invalid file: File is empty or too small');
  }

  // Check for SVG, HTML, or script payloads across the buffer
  const scanLimit = Math.min(buffer.length, 64 * 1024);
  const scanText = buffer.slice(0, scanLimit).toString('utf-8').toLowerCase();
  if (
    scanText.includes('<svg') ||
    scanText.includes('<?xml') ||
    scanText.includes('<!doctype') ||
    scanText.includes('<script') ||
    scanText.includes('<?php') ||
    scanText.includes('<html') ||
    scanText.includes('onload=') ||
    scanText.includes('onerror=')
  ) {
    throw new BadRequestException(
      'Security error: SVG, HTML, or script-bearing vector formats are not permitted. Upload raster PNG, JPEG, or WebP only.',
    );
  }

  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // WebP magic bytes: RIFF .... WEBP
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.length >= 12 &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  throw new BadRequestException(
    'Invalid file format: Only genuine PNG, JPEG, and WebP images are allowed based on magic bytes content inspection.',
  );
}

/**
 * Re-encodes the image server-side via Sharp to strip metadata (EXIF/GPS/comments) and embedded payloads.
 */
export async function sanitizeAndReencodeImage(
  buffer: Buffer,
  type: 'logo' | 'favicon',
): Promise<ImageValidationResult> {
  const maxBytes = type === 'logo' ? MAX_LOGO_BYTES : MAX_FAVICON_BYTES;
  if (buffer.length > maxBytes) {
    throw new BadRequestException(
      `File size exceeds maximum limit of ${maxBytes / 1024} KB for ${type}.`,
    );
  }

  const detectedType = detectMagicBytes(buffer);

  try {
    // Sharp strips EXIF, GPS, camera metadata, and embedded comments during re-encoding
    const image = sharp(buffer);
    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) {
      throw new BadRequestException('Malformed image: Unable to decode image dimensions.');
    }

    // Re-encode to clean PNG
    const sanitizedBuffer = await image
      .png({
        compressionLevel: 9,
        force: true,
      })
      .toBuffer();

    return {
      detectedType,
      sanitizedBuffer,
      mimeType: 'image/png',
    };
  } catch (err: any) {
    if (err instanceof BadRequestException) throw err;
    throw new BadRequestException(
      `Image processing failed: ${err.message || 'Corrupted or unreadable image file'}`,
    );
  }
}

/**
 * Generates an HMAC-SHA256 signed short-lived URL query payload.
 */
export function generateSignedUrlToken(
  secret: string,
  tenantId: string,
  filePath: string,
  ttlSeconds = 3600,
): { expiresAt: number; signature: string } {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${tenantId}:${filePath}:${expiresAt}`;
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return { expiresAt, signature };
}

/**
 * Verifies that the signed URL has not expired and the HMAC signature is authentic.
 */
export function verifySignedUrlToken(
  secret: string,
  tenantId: string,
  filePath: string,
  expiresAt: number,
  signature: string,
): boolean {
  const now = Math.floor(Date.now() / 1000);
  if (now > expiresAt) {
    return false;
  }

  const payload = `${tenantId}:${filePath}:${expiresAt}`;
  const expectedSignature = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  const sigBuf = Buffer.from(signature, 'hex');
  const expectedBuf = Buffer.from(expectedSignature, 'hex');

  if (sigBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}
