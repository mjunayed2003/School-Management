import * as crypto from 'crypto';

export interface BridgeAgentConfig {
  tenantId: string;
  deviceId: string;
  deviceSecret: string;
  endpointUrl: string;
  encryptionPassphrase: string;
  queueDir: string;
  autoUpdateEnabled?: boolean;
  updatePublicKeyPem?: string;
}

export class SecureConfig {
  /**
   * Validates runtime configuration parameters.
   */
  static validate(config: BridgeAgentConfig): void {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(config.tenantId)) {
      throw new Error('Invalid tenantId: must be a valid UUID');
    }

    if (!uuidRegex.test(config.deviceId)) {
      throw new Error('Invalid deviceId: must be a valid UUID');
    }

    if (!config.deviceSecret || config.deviceSecret.length < 32) {
      throw new Error('Invalid deviceSecret: must be at least 32 characters long');
    }

    if (
      !config.endpointUrl.startsWith('https://') &&
      !config.endpointUrl.startsWith('http://localhost')
    ) {
      throw new Error('Insecure endpointUrl: must use HTTPS (except for local testing)');
    }

    if (!config.encryptionPassphrase || config.encryptionPassphrase.length < 16) {
      throw new Error(
        'encryptionPassphrase must be at least 16 characters for AES-256 key derivation',
      );
    }
  }

  /**
   * Cryptographically verifies update packages against a trusted public key.
   * Auto-update is strictly rejected if unsigned or invalid.
   */
  static verifyUpdatePackage(
    packageBuffer: Buffer,
    signatureHex: string,
    trustedPublicKeyPem: string,
  ): boolean {
    try {
      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(packageBuffer);
      return verifier.verify(trustedPublicKeyPem, Buffer.from(signatureHex, 'hex'));
    } catch {
      return false;
    }
  }
}
