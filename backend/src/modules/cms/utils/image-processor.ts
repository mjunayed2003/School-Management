import { BadRequestException } from '@nestjs/common';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { ImageVariantUrls } from '../cms.types.js';

export type AllowedRasterImageType = 'png' | 'jpeg' | 'webp';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Validates image buffer content by inspecting magic bytes and rejecting scripts/SVG/HTML.
 */
export function validateImageMagicBytes(buffer: Buffer): AllowedRasterImageType {
  if (!buffer || buffer.length < 12) {
    throw new BadRequestException('Image file is empty or corrupted');
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new BadRequestException('Image size exceeds maximum limit of 5MB');
  }

  // Scan first 64KB for embedded scripts, SVG, XML, PHP or HTML tags
  const scanLimit = Math.min(buffer.length, 64 * 1024);
  const scanText = buffer.subarray(0, scanLimit).toString('utf-8').toLowerCase();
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
      'Security violation: SVG, HTML, or executable script formats are strictly forbidden. Upload raster PNG, JPEG, or WebP only.',
    );
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // WebP: RIFF ... WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  throw new BadRequestException(
    'Unsupported image format. Allowed formats are PNG, JPEG, and WebP.',
  );
}

/**
 * Re-encodes uploaded raster images and creates standardized size variants.
 */
export async function processAndSaveImageVariants(
  buffer: Buffer,
  tenantId: string,
  category: string,
): Promise<ImageVariantUrls> {
  validateImageMagicBytes(buffer);

  const safeCategory =
    category
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32) || 'general';
  const hash = crypto.randomBytes(16).toString('hex');
  const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
  const targetDir = path.resolve(baseRoot, 'uploads', tenantId, 'cms', safeCategory);

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const thumbFile = `${hash}-thumb.webp`;
  const medFile = `${hash}-medium.webp`;
  const largeFile = `${hash}-large.webp`;

  // 1. Thumbnail (320x240, cover fit)
  const thumbBuffer = await sharp(buffer)
    .resize(320, 240, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer();
  fs.writeFileSync(path.join(targetDir, thumbFile), thumbBuffer);

  // 2. Medium (800x600, inside fit)
  const medBuffer = await sharp(buffer)
    .resize(800, 600, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  fs.writeFileSync(path.join(targetDir, medFile), medBuffer);

  // 3. Large / Original (1280x960, inside fit)
  const largeBuffer = await sharp(buffer)
    .resize(1280, 960, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
  fs.writeFileSync(path.join(targetDir, largeFile), largeBuffer);

  const baseUrl = `/api/v1/cms/public/media/${safeCategory}`;

  return {
    thumbnail: `${baseUrl}/${thumbFile}`,
    medium: `${baseUrl}/${medFile}`,
    large: `${baseUrl}/${largeFile}`,
    original: `${baseUrl}/${largeFile}`,
  };
}
