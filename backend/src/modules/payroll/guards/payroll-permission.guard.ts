import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export type PayrollPermissionAction =
  'payroll.read' | 'payroll.prepare' | 'payroll.approve' | 'payroll.export' | 'payslip.self';

export const PAYROLL_PERMISSION_KEY = 'payroll_permission_action';
export const RequirePayrollPermission = (action: PayrollPermissionAction) =>
  SetMetadata(PAYROLL_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN', 'HEADMASTER']);
const FINANCE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'ACCOUNTANT',
  'FINANCE_OFFICER',
]);
const ALL_STAFF_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'ACCOUNTANT',
  'FINANCE_OFFICER',
  'VICE_PRINCIPAL',
  'TEACHER',
  'STAFF',
  'ACADEMIC_COORDINATOR',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class PayrollPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<PayrollPermissionAction>(
      PAYROLL_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: PayrollPermissionAction = requiredAction || 'payroll.read';
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = principal.role;

    switch (action) {
      case 'payroll.approve':
        // Only high administrative authority can approve payroll
        if (!ADMIN_ROLES.has(role)) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to approve payroll (${action})`,
          );
        }
        return true;

      case 'payroll.prepare':
      case 'payroll.export':
        if (!FINANCE_ROLES.has(role)) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to prepare or export payroll (${action})`,
          );
        }
        return true;

      case 'payroll.read':
        if (!FINANCE_ROLES.has(role)) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to view institutional payroll data (${action})`,
          );
        }
        return true;

      case 'payslip.self':
      default:
        // Any employee can view their own payslip
        if (!ALL_STAFF_ROLES.has(role)) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to access payslips (${action})`,
          );
        }
        return true;
    }
  }
}
