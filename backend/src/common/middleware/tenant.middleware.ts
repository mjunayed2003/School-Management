import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { ClsService } from 'nestjs-cls';
import jwt from 'jsonwebtoken';
import { TENANT_CONTEXT_KEYS } from '../context/tenant.context.js';

export interface DecodedJwtPayload {
  userId?: string;
  schoolId?: string;
  branchId?: string;
  role?: string;
  isSuperAdmin?: boolean;
  email?: string;
  [key: string]: any;
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly cls: ClsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    // 1. Extract tenant slug from host header or x-tenant-slug
    const host = req.headers.host || '';
    const customSlug = req.headers['x-tenant-slug'];
    let tenantSlug: string | null = null;

    if (typeof customSlug === 'string' && customSlug.trim()) {
      tenantSlug = customSlug.trim();
    } else {
      const parts = host.split('.');
      // e.g. 'school1.domain.com' or 'school1.localhost:3000'
      if (parts.length >= 3 && parts[0] !== 'www' && parts[0] !== 'admin') {
        tenantSlug = parts[0];
      }
    }

    if (tenantSlug) {
      this.cls.set(TENANT_CONTEXT_KEYS.TENANT_SLUG, tenantSlug);
      (req as any).tenantSlug = tenantSlug;
    }

    // 2. Extract JWT token from Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      try {
        const decoded = jwt.decode(token) as DecodedJwtPayload | null;
        if (decoded && typeof decoded === 'object') {
          if (decoded.schoolId) {
            this.cls.set(TENANT_CONTEXT_KEYS.SCHOOL_ID, decoded.schoolId);
          }
          if (decoded.branchId) {
            this.cls.set(TENANT_CONTEXT_KEYS.BRANCH_ID, decoded.branchId);
          }
          if (decoded.userId) {
            this.cls.set(TENANT_CONTEXT_KEYS.USER_ID, decoded.userId);
          }
          if (decoded.role) {
            this.cls.set(TENANT_CONTEXT_KEYS.ROLE, decoded.role);
          }
          if (decoded.isSuperAdmin !== undefined) {
            this.cls.set(
              TENANT_CONTEXT_KEYS.IS_SUPER_ADMIN,
              Boolean(decoded.isSuperAdmin),
            );
          }
        }
      } catch {
        // Token decode failed silently here; AuthGuard will reject if the route is protected
      }
    }

    next();
  }
}

