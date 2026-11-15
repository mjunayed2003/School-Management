import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';
import { FieldEncryptionService } from './field-encryption/field-encryption.service.js';

@Injectable()
export class CipherService {
  private readonly fieldEncryption: FieldEncryptionService;

  constructor(
    @Optional()
    @Inject(FieldEncryptionService)
    fieldEncryptionOrConfig?: FieldEncryptionService | ConfigService,
    @Optional()
    @Inject(ConfigService)
    config?: ConfigService,
  ) {
    if (
      fieldEncryptionOrConfig &&
      typeof (fieldEncryptionOrConfig as FieldEncryptionService).encryptField === 'function'
    ) {
      this.fieldEncryption = fieldEncryptionOrConfig as FieldEncryptionService;
    } else if (
      fieldEncryptionOrConfig &&
      typeof (fieldEncryptionOrConfig as ConfigService).get === 'function'
    ) {
      this.fieldEncryption = new FieldEncryptionService(fieldEncryptionOrConfig as ConfigService);
    } else if (config) {
      this.fieldEncryption = new FieldEncryptionService(config);
    } else {
      throw new Error('CipherService requires either FieldEncryptionService or ConfigService');
    }
  }

  /**
   * Encrypts plaintext using AES-256-GCM authenticated encryption.
   * Returns a versioned string: "v1:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>".
   */
  encrypt(plaintext: string): string {
    return this.fieldEncryption.encryptField(plaintext);
  }

  /**
   * Decrypts an authenticated ciphertext bundle created by encrypt().
   * Throws an error if tampering, corrupt data, or invalid authentication tag is encountered.
   */
  decrypt(bundle: string): string {
    return this.fieldEncryption.decryptField(bundle);
  }
}
