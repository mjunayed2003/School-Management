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
import type { TransportTracker } from '@prisma/client';

export interface TrackerAuthenticatedRequest extends Request {
  tracker?: TransportTracker;
  tenantId?: string;
  rawBody?: Buffer | string;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;

@Injectable()
export class TransportTrackerAuthGuard implements CanActivate {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<TrackerAuthenticatedRequest>();

    const trackerId = (req.headers['x-device-id'] || req.headers['x-tracker-id']) as
      string | undefined;
    const tenantId = req.headers['x-tenant-id'] as string | undefined;
    const timestampHeader = req.headers['x-timestamp'] as string | undefined;
    const nonce = req.headers['x-nonce'] as string | undefined;
    const signature = req.headers['x-signature'] as string | undefined;

    if (!trackerId || !tenantId || !timestampHeader || !nonce || !signature) {
      throw new UnauthorizedException(
        'Missing required tracker authentication headers (x-device-id/x-tracker-id, x-tenant-id, x-timestamp, x-nonce, x-signature)',
      );
    }

    // 1. Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(tenantId) || !uuidRegex.test(trackerId)) {
      throw new UnauthorizedException('Invalid tenant or tracker identifier format');
    }

    // 2. Validate timestamp skew (reject > 5 minutes in either direction)
    let timestampMs: number;
    if (/^\d+$/.test(timestampHeader)) {
      timestampMs = parseInt(timestampHeader, 10);
      if (timestampHeader.length === 10) {
        timestampMs *= 1000;
      }
    } else {
      timestampMs = Date.parse(timestampHeader);
    }

    if (isNaN(timestampMs)) {
      throw new UnauthorizedException('Invalid x-timestamp format');
    }

    const now = Date.now();
    if (Math.abs(now - timestampMs) > FIVE_MINUTES_MS) {
      throw new UnauthorizedException(
        'Request timestamp is outside the acceptable 5-minute clock skew window',
      );
    }

    // 3. Load tracker and verify tenant ownership within transaction
    return this.tenantDb.run(tenantId, async (tx) => {
      const tracker = await tx.transportTracker.findUnique({
        where: {
          tenantId_id: { tenantId, id: trackerId },
        },
      });

      if (!tracker) {
        throw new UnauthorizedException('Tracker not found or not registered for this tenant');
      }

      if (tracker.status !== 'ACTIVE') {
        throw new UnauthorizedException(
          `Tracker is inactive or revoked (status: ${tracker.status})`,
        );
      }

      // 4. Verify HMAC-SHA256 signature
      let secret: string;
      try {
        secret = this.cipherService.decrypt(tracker.secretCipher);
      } catch {
        throw new UnauthorizedException('Failed to decrypt tracker secret');
      }

      const method = req.method.toUpperCase();
      const path = req.originalUrl || req.url || '';

      let bodyHash: string;
      if (req.rawBody) {
        const bodyBuffer = Buffer.isBuffer(req.rawBody)
          ? req.rawBody
          : Buffer.from(req.rawBody, 'utf-8');
        bodyHash = crypto.createHash('sha256').update(bodyBuffer).digest('hex');
      } else if (req.body && Object.keys(req.body).length > 0) {
        bodyHash = crypto.createHash('sha256').update(JSON.stringify(req.body)).digest('hex');
      } else {
        bodyHash = crypto.createHash('sha256').update('').digest('hex');
      }

      const canonicalString = `${method}\n${path}\n${timestampHeader}\n${nonce}\n${bodyHash}`;
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(canonicalString)
        .digest('hex');

      const expectedBuf = Buffer.from(expectedSignature, 'utf-8');
      const actualBuf = Buffer.from(signature, 'utf-8');

      if (
        expectedBuf.length !== actualBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, actualBuf)
      ) {
        throw new UnauthorizedException('Invalid cryptographic tracker signature');
      }

      // 5. Check Nonce Replay Prevention
      const existingNonce = await tx.transportTrackerNonce.findUnique({
        where: {
          tenantId_trackerId_nonce: {
            tenantId,
            trackerId,
            nonce,
          },
        },
      });

      if (existingNonce) {
        throw new UnauthorizedException('Nonce has already been used (replay detected)');
      }

      await tx.transportTrackerNonce.create({
        data: {
          tenantId,
          trackerId,
          nonce,
        },
      });

      req.tracker = tracker;
      req.tenantId = tenantId;
      return true;
    });
  }
}
