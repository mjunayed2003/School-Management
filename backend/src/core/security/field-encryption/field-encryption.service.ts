import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service.js';
import { computeBlindIndex } from './blind-index.js';
import { maskField } from './field-masker.js';
import type { CiphertextBundle, FieldType, KeyRotationResult } from './field-encryption.types.js';

export class DecryptionAuthenticationError extends Error {
  constructor(
    message = 'Ciphertext authentication failed: data or authentication tag has been tampered with',
  ) {
    super(message);
    this.name = 'DecryptionAuthenticationError';
  }
}

export class InvalidCiphertextBundleError extends Error {
  constructor(message = 'Invalid or unsupported encrypted ciphertext bundle format') {
    super(message);
    this.name = 'InvalidCiphertextBundleError';
  }
}

export class UnknownEncryptionKeyVersionError extends Error {
  constructor(version: string) {
    super(`Encryption key version '${version}' is not available in configured key set`);
    this.name = 'UnknownEncryptionKeyVersionError';
  }
}

@Injectable()
export class FieldEncryptionService {
  private readonly keys = new Map<string, Buffer>();
  private readonly activeVersion: string;
  private readonly blindIndexKeyBuffer: Buffer;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    this.activeVersion =
      (this.config.get('encryptionCurrentVersion') as string | undefined) ?? 'v1';

    // 1. Load versioned encryption keys
    const rawKeysSecret = this.config.get('encryptionKeys');
    if (rawKeysSecret && typeof rawKeysSecret.unwrap === 'function') {
      const keysRecord = rawKeysSecret.unwrap() as Record<string, string>;
      for (const [version, keyStr] of Object.entries(keysRecord)) {
        this.keys.set(version, this.parseKeyToBuffer(keyStr, version));
      }
    }

    // Fallback: load single legacy encryptionKey if keys map was empty
    if (this.keys.size === 0) {
      const fallbackKeySecret = this.config.get('encryptionKey');
      const fallbackKey =
        fallbackKeySecret && typeof fallbackKeySecret.unwrap === 'function'
          ? fallbackKeySecret.unwrap()
          : (fallbackKeySecret as unknown as string);
      if (fallbackKey) {
        this.keys.set('v1', this.parseKeyToBuffer(fallbackKey, 'v1'));
      }
    }

    // Ensure active version key exists
    if (!this.keys.has(this.activeVersion)) {
      // If active version not set, but v1 exists, default active version to v1
      if (this.keys.has('v1')) {
        this.activeVersion = 'v1';
      } else {
        throw new Error(
          `Active encryption key version '${this.activeVersion}' is not found in configured key set`,
        );
      }
    }

    // 2. Load blind index key
    const rawBlindKeySecret = this.config.get('blindIndexKey');
    const isProd = this.config.get('isProduction');
    const placeholderKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const rawBlindKey =
      rawBlindKeySecret && typeof rawBlindKeySecret.unwrap === 'function'
        ? rawBlindKeySecret.unwrap()
        : (rawBlindKeySecret as unknown as string) || placeholderKey;

    if (isProd && (!rawBlindKeySecret || rawBlindKey === placeholderKey)) {
      throw new Error(
        'FATAL SECURITY VIOLATION: BLIND_INDEX_KEY is missing or uses insecure default in production',
      );
    }

    if (/^[0-9a-fA-F]{64}$/.test(rawBlindKey)) {
      this.blindIndexKeyBuffer = Buffer.from(rawBlindKey, 'hex');
    } else {
      this.blindIndexKeyBuffer = crypto.createHash('sha256').update(rawBlindKey).digest();
    }
  }

  private parseKeyToBuffer(keyStr: string, version: string): Buffer {
    const trimmed = keyStr.trim();
    if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
      return Buffer.from(trimmed, 'hex');
    }
    const b64Buf = Buffer.from(trimmed, 'base64');
    if (b64Buf.length === 32) {
      return b64Buf;
    }
    throw new Error(
      `Encryption key for version '${version}' must decode to 32 bytes (64 hex or 44 base64 characters)`,
    );
  }

  /**
   * Returns the currently active encryption key version used for new encryptions.
   */
  getActiveKeyVersion(): string {
    return this.activeVersion;
  }

  /**
   * Returns the list of all registered key versions available for decryption.
   */
  getConfiguredKeyVersions(): string[] {
    return Array.from(this.keys.keys());
  }

  /**
   * Encrypts plaintext using AES-256-GCM authenticated encryption.
   * Format: "${version}:${iv_hex}:${auth_tag_hex}:${ciphertext_hex}"
   *
   * @param plaintext Sensitive plaintext string
   * @param version Optional key version to use (defaults to current active version)
   */
  encryptField(plaintext: string, version = this.activeVersion): string {
    if (plaintext === null || plaintext === undefined) {
      throw new Error('Plaintext value cannot be null or undefined for encryption');
    }

    const key = this.keys.get(version);
    if (!key) {
      throw new UnknownEncryptionKeyVersionError(version);
    }

    // Standard 96-bit IV (12 bytes) uniquely generated per encryption
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag(); // 128-bit authentication tag

    return `${version}:${iv.toString('hex')}:${tag.toString('hex')}:${ciphertext.toString('hex')}`;
  }

  /**
   * Parses and validates a ciphertext bundle into its structural components.
   */
  parseBundle(bundle: string): CiphertextBundle {
    if (!bundle || typeof bundle !== 'string') {
      throw new InvalidCiphertextBundleError('Ciphertext bundle must be a non-empty string');
    }

    const parts = bundle.split(':');
    if (parts.length !== 4) {
      throw new InvalidCiphertextBundleError(
        'Ciphertext bundle must match format version:iv:tag:ciphertext',
      );
    }

    const [version, ivHex, tagHex, ciphertextHex] = parts as [string, string, string, string];

    if (!version || !ivHex || !tagHex || !ciphertextHex) {
      throw new InvalidCiphertextBundleError('Ciphertext bundle components cannot be empty');
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(version)) {
      throw new InvalidCiphertextBundleError(`Invalid version identifier '${version}'`);
    }

    if (ivHex.length !== 24 || tagHex.length !== 32) {
      throw new InvalidCiphertextBundleError(
        'Malformed IV or tag length (expected 24 hex chars for IV and 32 hex chars for tag)',
      );
    }

    return {
      version,
      ivHex,
      tagHex,
      ciphertextHex,
      rawBundle: bundle,
    };
  }

  /**
   * Decrypts an authenticated ciphertext bundle created by encryptField().
   * Automatically resolves key by version tag and verifies the 128-bit GCM authentication tag.
   */
  decryptField(bundle: string): string {
    const { version, ivHex, tagHex, ciphertextHex } = this.parseBundle(bundle);

    const key = this.keys.get(version);
    if (!key) {
      throw new UnknownEncryptionKeyVersionError(version);
    }

    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const ciphertext = Buffer.from(ciphertextHex, 'hex');

    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);

      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString('utf8');
    } catch (err: unknown) {
      throw new DecryptionAuthenticationError(
        `Failed to decrypt bundle: ${err instanceof Error ? err.message : 'tampering or tag mismatch detected'}`,
      );
    }
  }

  /**
   * Re-encrypts a ciphertext bundle if it was encrypted with an older key version.
   * If already using current key version, returns unchanged.
   */
  reencryptField(bundle: string): KeyRotationResult {
    const { version } = this.parseBundle(bundle);

    if (version === this.activeVersion) {
      return {
        changed: false,
        version: this.activeVersion,
        ciphertext: bundle,
      };
    }

    // Decrypt using the old key version
    const plaintext = this.decryptField(bundle);

    // Re-encrypt using the active key version with a fresh random IV
    const newCiphertext = this.encryptField(plaintext, this.activeVersion);

    return {
      changed: true,
      version: this.activeVersion,
      ciphertext: newCiphertext,
    };
  }

  /**
   * Computes a deterministic HMAC-SHA256 blind index for exact-match searches.
   */
  blindIndex(plaintext: string, type: FieldType = 'generic'): string {
    return computeBlindIndex(plaintext, this.blindIndexKeyBuffer, type);
  }

  /**
   * Masks a sensitive field value for safe UI presentation.
   */
  maskField(plaintext: string, type?: FieldType): string {
    return maskField(plaintext, type);
  }
}
