import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';

@Injectable()
export class CipherService {
  private readonly keyBuffer: Buffer;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    const hexKey = this.config.get('encryptionKey').unwrap();
    this.keyBuffer = Buffer.from(hexKey, 'hex');
    if (this.keyBuffer.length !== 32) {
      throw new Error(
        'ENCRYPTION_KEY must be exactly 32 bytes (64 hex characters) for AES-256-GCM',
      );
    }
  }

  /**
   * Encrypts plaintext using AES-256-GCM authenticated encryption.
   * Returns a versioned string: "v1:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>".
   */
  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12); // Standard 96-bit IV for AES-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', this.keyBuffer, iv);

    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

    const tag = cipher.getAuthTag(); // 128-bit authentication tag

    return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${ciphertext.toString('hex')}`;
  }

  /**
   * Decrypts an authenticated ciphertext bundle created by encrypt().
   * Throws an error if tampering, corrupt data, or invalid authentication tag is encountered.
   */
  decrypt(bundle: string): string {
    const parts = bundle.split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') {
      throw new Error('Invalid or unsupported encrypted bundle format');
    }

    const ivHex = parts[1]!;
    const tagHex = parts[2]!;
    const ciphertextHex = parts[3]!;

    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const ciphertext = Buffer.from(ciphertextHex, 'hex');

    if (iv.length !== 12 || tag.length !== 16) {
      throw new Error('Malformed IV or authentication tag in encrypted payload');
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', this.keyBuffer, iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    return decrypted.toString('utf8');
  }
}
