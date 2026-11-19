import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import type { Request } from 'express';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import type { Device } from '@prisma/client';

export interface DeviceAuthenticatedRequest extends Request {
  device?: Device;
  tenantId?: string;
  rawBody?: Buffer | string;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;

@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<DeviceAuthenticatedRequest>();

    const deviceId = req.headers['x-device-id'] as string | undefined;
    const tenantId = req.headers['x-tenant-id'] as string | undefined;
    const timestampHeader = req.headers['x-timestamp'] as string | undefined;
    const nonce = req.headers['x-nonce'] as string | undefined;
    const signature = req.headers['x-signature'] as string | undefined;

    if (!deviceId || !tenantId || !timestampHeader || !nonce || !signature) {
      throw new UnauthorizedException(
        'Missing required device authentication headers (x-device-id, x-tenant-id, x-timestamp, x-nonce, x-signature)',
      );
    }

    // 1. Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(tenantId) || !uuidRegex.test(deviceId)) {
      throw new UnauthorizedException('Invalid tenant or device identifier format');
    }

    // 2. Validate timestamp skew (reject > 5 minutes in either direction)
    let timestampMs: number;
    if (/^\d+$/.test(timestampHeader)) {
      timestampMs = parseInt(timestampHeader, 10);
      // Support epoch in seconds if 10 digits
      if (timestampHeader.length === 10) {
        timestampMs *= 1000;
      }
    } else {
      timestampMs = new Date(timestampHeader).getTime();
    }

    if (isNaN(timestampMs)) {
      throw new UnauthorizedException('Invalid x-timestamp header');
    }

    const now = Date.now();
    if (Math.abs(now - timestampMs) > FIVE_MINUTES_MS) {
      throw new UnauthorizedException(
        'Request timestamp is outside the allowed 5-minute clock skew window',
      );
    }

    // 3. Retrieve device credential cipher strictly within tenant boundary
    const device = await this.tenantDb.run(tenantId, async (tx) => {
      const dev = await tx.device.findFirst({
        where: { tenantId, id: deviceId },
      });

      if (!dev) {
        throw new UnauthorizedException('Unknown device');
      }

      if (dev.status !== 'ACTIVE') {
        throw new UnauthorizedException(`Device is not active (status: ${dev.status})`);
      }

      return dev;
    });

    // 4. Verify HMAC-SHA256 signature BEFORE state mutation or nonce recording
    let secret: string;
    try {
      secret = this.cipherService.decrypt(device.credentialCipher);
    } catch {
      throw new UnauthorizedException('Failed to decrypt device credentials');
    }

    // Compute body hash
    let bodyString = '';
    if (req.rawBody) {
      bodyString = typeof req.rawBody === 'string' ? req.rawBody : req.rawBody.toString('utf8');
    } else if (req.body && Object.keys(req.body).length > 0) {
      bodyString = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    }

    const bodyHash = crypto.createHash('sha256').update(bodyString).digest('hex');
    const method = req.method.toUpperCase();
    const path = req.originalUrl ? req.originalUrl.split('?')[0] : req.url.split('?')[0];

    const canonicalString = `${method}\n${path}\n${timestampHeader}\n${nonce}\n${bodyHash}`;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(canonicalString)
      .digest('hex');

    const sigBuf = Buffer.from(signature.toLowerCase(), 'hex');
    const expectedBuf = Buffer.from(expectedSignature.toLowerCase(), 'hex');

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new UnauthorizedException('Invalid device signature');
    }

    // 5. Signature verified! Now atomically check and record nonce and update lastSeenAt
    await this.tenantDb.run(tenantId, async (tx) => {
      // Check replay attack via nonce
      const existingNonce = await tx.deviceNonce.findUnique({
        where: {
          tenantId_deviceId_nonce: {
            tenantId,
            deviceId,
            nonce,
          },
        },
      });

      if (existingNonce) {
        throw new UnauthorizedException('Replayed nonce detected; request rejected');
      }

      // Record nonce
      await tx.deviceNonce.create({
        data: {
          tenantId,
          deviceId,
          nonce,
          expiresAt: new Date(now + 10 * 60 * 1000),
        },
      });

      // Update last seen
      await tx.device.update({
        where: { tenantId_id: { tenantId, id: deviceId } },
        data: { lastSeenAt: new Date() },
      });
    });

    // Attach verified device and tenant context to request
    req.device = device;
    req.tenantId = tenantId;

    return true;
  }
}
