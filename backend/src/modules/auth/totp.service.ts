import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import qrcode from 'qrcode';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i]!;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i]!;
    const val = BASE32_ALPHABET.indexOf(char);
    if (val === -1) {
      throw new Error(`Invalid Base32 character: ${char}`);
    }
    value = (value << 5) | val;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

@Injectable()
export class TotpService {
  /**
   * Generates a 20-byte cryptographically secure random Base32 TOTP secret (160 bits, RFC 4226).
   */
  generateSecret(): string {
    const randomBytes = crypto.randomBytes(20);
    return base32Encode(randomBytes);
  }

  /**
   * Formats the standard otpauth URI.
   */
  getOtpauthUri(secret: string, email: string, issuer = 'SmartCampus'): string {
    const cleanEmail = email.trim();
    return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(cleanEmail)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
  }

  /**
   * Generates a QR code data URL (image/png;base64) for visual authenticator scanning.
   */
  async generateQrCodeDataUrl(otpauthUri: string): Promise<string> {
    return qrcode.toDataURL(otpauthUri, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 256,
    });
  }

  /**
   * Computes the 6-digit TOTP code for a given 30-second time step.
   */
  computeTotp(secretBase32: string, step?: number | bigint): string {
    const activeStep = step !== undefined ? Number(step) : Math.floor(Date.now() / 1000 / 30);
    const secretKey = base32Decode(secretBase32);

    const counterBuffer = Buffer.alloc(8);
    counterBuffer.writeBigUInt64BE(BigInt(activeStep), 0);

    const hmac = crypto.createHmac('sha1', secretKey);
    hmac.update(counterBuffer);
    const digest = hmac.digest();

    const offset = digest[19]! & 0x0f;
    const codeInt =
      ((digest[offset]! & 0x7f) << 24) |
      ((digest[offset + 1]! & 0xff) << 16) |
      ((digest[offset + 2]! & 0xff) << 8) |
      (digest[offset + 3]! & 0xff);

    return (codeInt % 1_000_000).toString().padStart(6, '0');
  }

  /**
   * Convenience alias for computeTotp.
   */
  generateTotp(secretBase32: string, step?: number | bigint): string {
    return this.computeTotp(secretBase32, step);
  }

  /**
   * Returns current 30s epoch step.
   */
  getCurrentStep(): bigint {
    return BigInt(Math.floor(Date.now() / 1000 / 30));
  }

  /**
   * Verifies an input TOTP code with time-drift tolerance (+/- 1 window = +/- 30s)
   * and strict replay protection (cannot reuse a code already verified at step <= lastVerifiedStep).
   */
  verifyTotp(
    secretBase32: string,
    code: string,
    lastVerifiedStep?: bigint | null,
    window = 1,
  ): { valid: boolean; step?: bigint } {
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      return { valid: false };
    }

    const currentStep = BigInt(Math.floor(Date.now() / 1000 / 30));

    // Evaluate allowed drift window: [-window, 0, +window]
    for (let delta = -window; delta <= window; delta++) {
      const candidateStep = currentStep + BigInt(delta);

      // Replay protection: if candidateStep was already verified, reject replay attack
      if (
        lastVerifiedStep !== undefined &&
        lastVerifiedStep !== null &&
        candidateStep <= lastVerifiedStep
      ) {
        continue;
      }

      const expectedCode = this.computeTotp(secretBase32, Number(candidateStep));
      const codeBuffer = Buffer.from(cleanCode);
      const expectedBuffer = Buffer.from(expectedCode);

      if (
        codeBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(codeBuffer, expectedBuffer)
      ) {
        return { valid: true, step: candidateStep };
      }
    }

    return { valid: false };
  }

  /**
   * Generates 10 single-use recovery codes.
   * Returns raw plain codes (shown to user ONCE) and SHA-256 hashes (stored in database).
   */
  generateRecoveryCodes(count = 10): { plainCodes: string[]; hashedCodes: string[] } {
    const plainCodes: string[] = [];
    const hashedCodes: string[] = [];

    for (let i = 0; i < count; i++) {
      // 8 random bytes = 16 hex chars, formatted as "xxxx-xxxx-xxxx-xxxx"
      const rawHex = crypto.randomBytes(8).toString('hex');
      const formatted = `${rawHex.slice(0, 4)}-${rawHex.slice(4, 8)}-${rawHex.slice(8, 12)}-${rawHex.slice(12, 16)}`;
      plainCodes.push(formatted);
      hashedCodes.push(this.hashRecoveryCode(formatted));
    }

    return { plainCodes, hashedCodes };
  }

  /**
   * Hashes a recovery code using SHA-256 (normalized: lowercase, stripped hyphens/spaces).
   */
  hashRecoveryCode(code: string): string {
    const normalized = code.toLowerCase().replace(/[^a-z0-9]/g, '');
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }
}
