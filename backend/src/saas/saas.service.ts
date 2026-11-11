import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../database/prisma.service.js';
import { AuthenticatedUser } from '../common/guards/jwt-auth.guard.js';
import type { CreateSchoolDto } from './schemas/create-school.schema.js';
import type { UpdateSchoolDto } from './schemas/update-school.schema.js';
import type { UpdateSubscriptionDto } from './schemas/update-subscription.schema.js';
import type {
  CreateInvoiceDto,
  PayInvoiceDto,
} from './schemas/create-invoice.schema.js';
import type { RechargeSmsDto } from './schemas/recharge-sms.schema.js';
import type { UpdateSettingDto } from './schemas/update-setting.schema.js';

@Injectable()
export class SaasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private get jwtSecret(): string {
    return (
      this.configService.get<string>('JWT_SECRET') ||
      'super-secret-jwt-key-change-in-production-min-32-chars'
    );
  }

  // ==========================================
  // 1. Audit Logging Helper
  // ==========================================
  async logAudit(params: {
    actorId?: string;
    actorType?: 'SUPER_ADMIN' | 'SYSTEM' | 'USER';
    action: string;
    targetType?: string;
    targetId?: string;
    schoolId?: string;
    metadata?: any;
    ipAddress?: string;
  }) {
    try {
      await this.prisma.raw.systemAuditLog.create({
        data: {
          actorId: params.actorId,
          actorType: params.actorType ?? 'SUPER_ADMIN',
          action: params.action,
          targetType: params.targetType,
          targetId: params.targetId,
          schoolId: params.schoolId,
          metadata: params.metadata,
          ipAddress: params.ipAddress,
        },
      });
    } catch (err) {
      console.error('Failed to write audit log:', err);
    }
  }

  // ==========================================
  // 2. Dashboard Analytics
  // ==========================================
  async getDashboardStats() {
    const totalSchools = await this.prisma.raw.school.count();
    const activeSchools = await this.prisma.raw.school.count({
      where: { isActive: true },
    });
    const totalUsers = await this.prisma.raw.user.count({
      where: { isSuperAdmin: false },
    });

    const subscriptions = await this.prisma.raw.subscription.groupBy({
      by: ['status'],
      _count: { _all: true },
    });

    const statusCounts: Record<string, number> = {
      TRIALING: 0,
      ACTIVE: 0,
      PAST_DUE: 0,
      EXPIRED: 0,
      CANCELLED: 0,
    };
    for (const s of subscriptions) {
      statusCounts[s.status] = s._count._all;
    }

    // Revenue calculation from paid SaaS invoices
    const paidInvoices = await this.prisma.raw.saasInvoice.aggregate({
      where: { status: 'PAID' },
      _sum: { totalAmount: true },
    });

    const totalRevenue = paidInvoices._sum.totalAmount
      ? Number(paidInvoices._sum.totalAmount)
      : 0;

    // Subscriptions expiring soon (within next 7 days)
    const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const expiringSoon = await this.prisma.raw.subscription.findMany({
      where: {
        status: { in: ['TRIALING', 'ACTIVE'] },
        endDate: { lte: sevenDaysFromNow, gte: new Date() },
      },
      include: {
        school: { select: { id: true, name: true, slug: true } },
        plan: { select: { name: true } },
      },
      take: 5,
    });

    return {
      overview: {
        totalSchools,
        activeSchools,
        inactiveSchools: totalSchools - activeSchools,
        totalUsers,
        totalRevenue,
      },
      subscriptions: statusCounts,
      expiringSoon: expiringSoon.map((sub) => ({
        schoolId: sub.school.id,
        schoolName: sub.school.name,
        schoolSlug: sub.school.slug,
        planName: sub.plan.name,
        status: sub.status,
        endDate: sub.endDate,
      })),
    };
  }

  // ==========================================
  // 3. School Management (CRUD)
  // ==========================================
  async listSchools(query: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    status?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const [schools, total] = await Promise.all([
      this.prisma.raw.school.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { plan: true },
          },
          smsWallet: true,
          _count: {
            select: { users: true, branches: true },
          },
        },
      }),
      this.prisma.raw.school.count({ where }),
    ]);

    return {
      data: schools.map((s) => {
        const activeSub = s.subscriptions[0] || null;
        return {
          id: s.id,
          name: s.name,
          slug: s.slug,
          subdomain: s.subdomain,
          phone: s.phone,
          email: s.email,
          isActive: s.isActive,
          createdAt: s.createdAt,
          totalUsers: s._count.users,
          totalBranches: s._count.branches,
          smsBalance: s.smsWallet?.balance ?? 0,
          subscription: activeSub
            ? {
                planName: activeSub.plan.name,
                planSlug: activeSub.plan.slug,
                status: activeSub.status,
                endDate: activeSub.endDate,
                trialEndsAt: activeSub.trialEndsAt,
              }
            : null,
        };
      }),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getSchoolDetails(schoolId: string) {
    const school = await this.prisma.raw.school.findUnique({
      where: { id: schoolId },
      include: {
        branches: true,
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          include: {
            plan: {
              include: { features: true },
            },
          },
        },
        smsWallet: {
          include: {
            transactions: {
              orderBy: { createdAt: 'desc' },
              take: 10,
            },
          },
        },
        saasInvoices: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        users: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: {
            userRoles: {
              include: { role: true },
            },
          },
        },
        _count: {
          select: { users: true, branches: true },
        },
      },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }

    return school;
  }

  async createSchool(
    dto: CreateSchoolDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const existing = await this.prisma.raw.school.findFirst({
      where: {
        OR: [{ slug: dto.slug }, { email: dto.email }],
      },
    });

    if (existing) {
      if (existing.slug === dto.slug) {
        throw new ConflictException('School with this URL slug already exists');
      }
      throw new ConflictException('School with this email already exists');
    }

    const plan = await this.prisma.raw.plan.findUnique({
      where: { id: dto.planId },
    });

    if (!plan) {
      throw new NotFoundException('Selected subscription plan not found');
    }

    const passwordHash = await bcrypt.hash(dto.adminPassword, 12);
    const now = new Date();
    const trialDays = dto.trialDays ?? 14;
    const trialEnd = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
    const graceEnd = new Date(trialEnd.getTime() + 7 * 24 * 60 * 60 * 1000);

    const result = await this.prisma.raw.$transaction(async (tx) => {
      const school = await tx.school.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          subdomain: dto.subdomain ?? dto.slug,
          address: dto.address,
          phone: dto.phone,
          email: dto.email,
          website: dto.website,
        },
      });

      const branch = await tx.branch.create({
        data: {
          schoolId: school.id,
          name: 'Main Campus',
          code: 'MAIN',
          address: dto.address,
          phone: dto.phone,
          isDefault: true,
        },
      });

      const defaultRoles = [
        { name: 'School Admin', slug: 'school_admin' },
        { name: 'Teacher', slug: 'teacher' },
        { name: 'Student', slug: 'student' },
        { name: 'Parent', slug: 'parent' },
        { name: 'Accountant', slug: 'accountant' },
      ];

      const roles = await Promise.all(
        defaultRoles.map((r) =>
          tx.role.create({
            data: {
              schoolId: school.id,
              name: r.name,
              slug: r.slug,
              isSystem: true,
            },
          }),
        ),
      );

      const adminRole = roles.find((r) => r.slug === 'school_admin')!;
      const allPermissions = await tx.permission.findMany();
      if (allPermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: allPermissions.map((p) => ({
            roleId: adminRole.id,
            permissionId: p.id,
          })),
          skipDuplicates: true,
        });
      }

      const subscription = await tx.subscription.create({
        data: {
          schoolId: school.id,
          planId: plan.id,
          status: trialDays > 0 ? 'TRIALING' : 'ACTIVE',
          startDate: now,
          endDate: trialEnd,
          trialEndsAt: trialDays > 0 ? trialEnd : null,
          graceEndsAt: graceEnd,
        },
      });

      const wallet = await tx.smsWallet.create({
        data: {
          schoolId: school.id,
          balance: dto.initialSmsCredits ?? 50,
        },
      });

      const adminUser = await tx.user.create({
        data: {
          schoolId: school.id,
          branchId: branch.id,
          email: dto.adminEmail,
          passwordHash,
          firstName: dto.adminFirstName,
          lastName: dto.adminLastName,
          phone: dto.phone,
          status: 'ACTIVE',
        },
      });

      await tx.userRole.create({
        data: {
          userId: adminUser.id,
          roleId: adminRole.id,
        },
      });

      return { school, branch, subscription, wallet, adminUser };
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'CREATE_SCHOOL',
      targetType: 'school',
      targetId: result.school.id,
      schoolId: result.school.id,
      metadata: { schoolName: result.school.name, planId: dto.planId },
      ipAddress: meta?.ip,
    });

    return result;
  }

  async updateSchool(
    schoolId: string,
    dto: UpdateSchoolDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const school = await this.prisma.raw.school.findUnique({
      where: { id: schoolId },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }

    const updated = await this.prisma.raw.school.update({
      where: { id: schoolId },
      data: dto,
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'UPDATE_SCHOOL',
      targetType: 'school',
      targetId: schoolId,
      schoolId,
      metadata: { changes: dto },
      ipAddress: meta?.ip,
    });

    return updated;
  }

  // ==========================================
  // 4. Impersonation Mode (Login as School Admin)
  // ==========================================
  async impersonateSchool(
    schoolId: string,
    superAdmin: AuthenticatedUser,
    meta?: { ip?: string; userAgent?: string },
  ) {
    const school = await this.prisma.raw.school.findUnique({
      where: { id: schoolId },
      include: {
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            plan: { include: { features: true } },
          },
        },
      },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }

    // Find a school_admin user in this school
    const schoolAdminUser = await this.prisma.raw.user.findFirst({
      where: {
        schoolId,
        userRoles: {
          some: {
            role: { slug: 'school_admin' },
          },
        },
      },
      include: {
        userRoles: { include: { role: true } },
      },
    });

    if (!schoolAdminUser) {
      throw new NotFoundException(
        'No administrator user found in target school to impersonate',
      );
    }

    const payload = {
      userId: schoolAdminUser.id,
      schoolId: school.id,
      branchId: schoolAdminUser.branchId,
      email: schoolAdminUser.email,
      role: 'school_admin',
      isSuperAdmin: false,
      isImpersonated: true,
      impersonatorId: superAdmin.userId,
    };

    const impersonationToken = jwt.sign(payload, this.jwtSecret, {
      expiresIn: '2h', // Impersonation session valid for 2 hours
    });

    await this.logAudit({
      actorId: superAdmin.userId,
      actorType: 'SUPER_ADMIN',
      action: 'IMPERSONATE_SCHOOL',
      targetType: 'school',
      targetId: school.id,
      schoolId: school.id,
      metadata: {
        impersonatedUserId: schoolAdminUser.id,
        impersonatedEmail: schoolAdminUser.email,
      },
      ipAddress: meta?.ip,
    });

    const activeSub = school.subscriptions[0] || null;
    const features =
      activeSub?.plan.features.map((f) => f.featureKey) ?? [];

    return {
      accessToken: impersonationToken,
      school: {
        id: school.id,
        name: school.name,
        slug: school.slug,
      },
      user: {
        id: schoolAdminUser.id,
        email: schoolAdminUser.email,
        firstName: schoolAdminUser.firstName,
        lastName: schoolAdminUser.lastName,
        role: 'school_admin',
      },
      features,
      isImpersonated: true,
    };
  }

  // ==========================================
  // 5. Subscription Billing & Invoicing
  // ==========================================
  async updateSubscription(
    schoolId: string,
    dto: UpdateSubscriptionDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const currentSub = await this.prisma.raw.subscription.findFirst({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
    });

    if (!currentSub) {
      throw new NotFoundException('No subscription found for this school');
    }

    const data: any = {};
    if (dto.planId) {
      const plan = await this.prisma.raw.plan.findUnique({
        where: { id: dto.planId },
      });
      if (!plan) throw new NotFoundException('Plan not found');
      data.planId = dto.planId;
    }
    if (dto.status) {
      data.status = dto.status;
    }
    if (dto.billingCycle) {
      data.billingCycle = dto.billingCycle;
    }
    if (dto.extendDays) {
      const baseDate = currentSub.endDate > new Date() ? currentSub.endDate : new Date();
      data.endDate = new Date(
        baseDate.getTime() + dto.extendDays * 24 * 60 * 60 * 1000,
      );
    }
    if (dto.graceDays) {
      const baseDate = data.endDate || currentSub.endDate;
      data.graceEndsAt = new Date(
        baseDate.getTime() + dto.graceDays * 24 * 60 * 60 * 1000,
      );
    }

    const updated = await this.prisma.raw.subscription.update({
      where: { id: currentSub.id },
      data,
      include: { plan: true },
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'UPDATE_SUBSCRIPTION',
      targetType: 'subscription',
      targetId: currentSub.id,
      schoolId,
      metadata: { changes: dto },
      ipAddress: meta?.ip,
    });

    return updated;
  }

  async createInvoice(
    schoolId: string,
    dto: CreateInvoiceDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const subscription = await this.prisma.raw.subscription.findFirst({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) {
      throw new NotFoundException('School has no active subscription');
    }

    const invoiceNumber = `INV-${Date.now().toString().slice(-8)}-${uuidv4().slice(0, 4).toUpperCase()}`;
    const totalAmount = dto.amount + (dto.tax ?? 0);

    const invoice = await this.prisma.raw.saasInvoice.create({
      data: {
        schoolId,
        subscriptionId: subscription.id,
        invoiceNumber,
        amount: dto.amount,
        tax: dto.tax ?? 0,
        totalAmount,
        status: 'DRAFT',
        dueDate: new Date(dto.dueDate),
      },
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'CREATE_SAAS_INVOICE',
      targetType: 'saas_invoice',
      targetId: invoice.id,
      schoolId,
      metadata: { invoiceNumber, totalAmount },
      ipAddress: meta?.ip,
    });

    return invoice;
  }

  async listInvoices(query: {
    page?: number;
    limit?: number;
    schoolId?: string;
    status?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.schoolId) where.schoolId = query.schoolId;
    if (query.status) where.status = query.status;

    const [invoices, total] = await Promise.all([
      this.prisma.raw.saasInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          school: { select: { id: true, name: true, slug: true } },
          subscription: {
            include: { plan: { select: { name: true, slug: true } } },
          },
        },
      }),
      this.prisma.raw.saasInvoice.count({ where }),
    ]);

    return {
      data: invoices,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async payInvoice(
    invoiceId: string,
    dto: PayInvoiceDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const invoice = await this.prisma.raw.saasInvoice.findUnique({
      where: { id: invoiceId },
      include: { subscription: true },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (invoice.status === 'PAID') {
      throw new BadRequestException('Invoice is already paid');
    }

    const updated = await this.prisma.raw.$transaction(async (tx) => {
      const paidInvoice = await tx.saasInvoice.update({
        where: { id: invoiceId },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentMethod: dto.paymentMethod,
          paymentReference: dto.paymentReference,
        },
      });

      // Renew / activate subscription if PAST_DUE or EXPIRED
      const sub = invoice.subscription;
      const extensionDays = sub.billingCycle === 'ANNUAL' ? 365 : 30;
      const baseDate = sub.endDate > new Date() ? sub.endDate : new Date();
      const newEndDate = new Date(
        baseDate.getTime() + extensionDays * 24 * 60 * 60 * 1000,
      );

      await tx.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'ACTIVE',
          endDate: newEndDate,
          graceEndsAt: new Date(newEndDate.getTime() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return paidInvoice;
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'PAY_SAAS_INVOICE',
      targetType: 'saas_invoice',
      targetId: invoiceId,
      schoolId: invoice.schoolId,
      metadata: { paymentMethod: dto.paymentMethod, ref: dto.paymentReference },
      ipAddress: meta?.ip,
    });

    return updated;
  }

  // ==========================================
  // 6. SMS Wallet Recharge & Add-on Store
  // ==========================================
  async rechargeSmsWallet(
    schoolId: string,
    dto: RechargeSmsDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const school = await this.prisma.raw.school.findUnique({
      where: { id: schoolId },
    });
    if (!school) throw new NotFoundException('School not found');

    const result = await this.prisma.raw.$transaction(async (tx) => {
      let wallet = await tx.smsWallet.findUnique({ where: { schoolId } });
      if (!wallet) {
        wallet = await tx.smsWallet.create({
          data: { schoolId, balance: 0 },
        });
      }

      const balanceBefore = wallet.balance;
      const balanceAfter = balanceBefore + dto.credits;

      const updatedWallet = await tx.smsWallet.update({
        where: { id: wallet.id },
        data: { balance: balanceAfter },
      });

      const transaction = await tx.smsTransaction.create({
        data: {
          schoolId,
          smsWalletId: wallet.id,
          type: 'CREDIT',
          amount: dto.credits,
          balanceBefore,
          balanceAfter,
          description: dto.description ?? 'Manual Recharge by Super Admin',
          reference: dto.reference,
        },
      });

      return { wallet: updatedWallet, transaction };
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'RECHARGE_SMS_WALLET',
      targetType: 'sms_wallet',
      targetId: result.wallet.id,
      schoolId,
      metadata: { credits: dto.credits, amountPaid: dto.amountPaid },
      ipAddress: meta?.ip,
    });

    return result;
  }

  async getSmsWallet(schoolId: string) {
    const wallet = await this.prisma.raw.smsWallet.findUnique({
      where: { schoolId },
      include: {
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!wallet) {
      return { balance: 0, transactions: [] };
    }

    return wallet;
  }

  // ==========================================
  // 7. Global Configurations (System Settings)
  // ==========================================
  async getSystemSettings(category?: string) {
    const where = category ? { category } : {};
    return this.prisma.raw.systemSetting.findMany({ where });
  }

  async updateSystemSetting(
    key: string,
    dto: UpdateSettingDto,
    actorId: string,
    meta?: { ip?: string },
  ) {
    const setting = await this.prisma.raw.systemSetting.upsert({
      where: { key },
      update: {
        value: dto.value,
        ...(dto.category ? { category: dto.category } : {}),
      },
      create: {
        key,
        value: dto.value,
        category: dto.category ?? 'GENERAL',
      },
    });

    await this.logAudit({
      actorId,
      actorType: 'SUPER_ADMIN',
      action: 'UPDATE_SYSTEM_SETTING',
      targetType: 'system_setting',
      targetId: setting.id,
      metadata: { key, updatedValue: dto.value },
      ipAddress: meta?.ip,
    });

    return setting;
  }

  // ==========================================
  // 8. System Audit Logs
  // ==========================================
  async getAuditLogs(query: {
    page?: number;
    limit?: number;
    schoolId?: string;
    action?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.schoolId) where.schoolId = query.schoolId;
    if (query.action) where.action = query.action;

    const [logs, total] = await Promise.all([
      this.prisma.raw.systemAuditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.raw.systemAuditLog.count({ where }),
    ]);

    return {
      data: logs,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ==========================================
  // 9. Public Tenant Discovery API
  // ==========================================
  async getPublicTenantInfo(query: { domain?: string; slug?: string }) {
    if (!query.domain && !query.slug) {
      throw new BadRequestException('Either domain or slug parameter is required');
    }

    let school = null;

    if (query.slug) {
      school = await this.prisma.raw.school.findFirst({
        where: { slug: query.slug, isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          subdomain: true,
          customDomain: true,
          logo: true,
          address: true,
          phone: true,
          email: true,
          website: true,
          establishedYear: true,
        },
      });
    } else if (query.domain) {
      const cleanDomain = query.domain.replace(/^https?:\/\//, '').split('/')[0];
      const parts = cleanDomain.split('.');
      const sub = parts[0];

      school = await this.prisma.raw.school.findFirst({
        where: {
          OR: [
            { customDomain: cleanDomain },
            { subdomain: sub },
            { slug: sub },
          ],
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          subdomain: true,
          customDomain: true,
          logo: true,
          address: true,
          phone: true,
          email: true,
          website: true,
          establishedYear: true,
        },
      });
    }

    if (!school) {
      throw new NotFoundException('School not found or inactive');
    }

    return school;
  }
}

