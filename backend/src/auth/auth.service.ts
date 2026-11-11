import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../database/prisma.service.js';
import { RegisterSchoolDto } from './schemas/register-school.schema.js';
import { LoginDto } from './schemas/login.schema.js';
import { RefreshTokenDto } from './schemas/refresh-token.schema.js';

@Injectable()
export class AuthService {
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

  private get jwtRefreshSecret(): string {
    return (
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      'super-secret-refresh-key-change-in-production-min-32-chars'
    );
  }

  private get jwtExpiration(): string {
    return this.configService.get<string>('JWT_EXPIRATION') || '15m';
  }

  private generateTokens(payload: {
    userId: string;
    schoolId: string;
    branchId?: string | null;
    email: string;
    role?: string;
    isSuperAdmin?: boolean;
  }) {
    const accessToken = jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiration as any,
    });

    const refreshToken = jwt.sign(
      { userId: payload.userId, schoolId: payload.schoolId, jti: uuidv4() },
      this.jwtRefreshSecret,
      { expiresIn: '7d' },
    );

    return { accessToken, refreshToken };
  }

  async registerSchool(
    dto: RegisterSchoolDto,
    meta?: { ip?: string; userAgent?: string },
  ) {
    // 1. Check uniqueness for slug and school email using raw client (no tenant filter)
    const existingSchool = await this.prisma.raw.school.findFirst({
      where: {
        OR: [{ slug: dto.schoolSlug }, { email: dto.email }],
      },
    });

    if (existingSchool) {
      if (existingSchool.slug === dto.schoolSlug) {
        throw new ConflictException('School with this URL slug already exists');
      }
      throw new ConflictException('School with this email already exists');
    }

    // 2. Select plan (fallback to basic plan or first available)
    let plan = null;
    if (dto.planId) {
      plan = await this.prisma.raw.plan.findUnique({
        where: { id: dto.planId },
      });
      if (!plan) {
        throw new NotFoundException('Selected subscription plan not found');
      }
    } else {
      plan = await this.prisma.raw.plan.findFirst({
        where: { slug: 'basic' },
      });
      if (!plan) {
        plan = await this.prisma.raw.plan.findFirst({
          orderBy: { sortOrder: 'asc' },
        });
      }
    }

    if (!plan) {
      throw new BadRequestException(
        'No active subscription plan found in system. Please seed plans first.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.adminPassword, 12);
    const now = new Date();
    const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000); // 14 days trial

    // 3. Atomic Provisioning via raw client transaction
    return this.prisma.raw.$transaction(async (tx) => {
      // 3a. Create School
      const school = await tx.school.create({
        data: {
          name: dto.schoolName,
          slug: dto.schoolSlug,
          subdomain: dto.schoolSlug,
          address: dto.address,
          phone: dto.phone,
          email: dto.email,
        },
      });

      // 3b. Create Default Main Branch
      const branch = await tx.branch.create({
        data: {
          schoolId: school.id,
          name: 'Main Branch',
          code: 'MAIN',
          address: dto.address,
          phone: dto.phone,
          isDefault: true,
        },
      });

      // 3c. Create Default System Roles
      const defaultRoleSlugs = [
        { name: 'School Admin', slug: 'school_admin' },
        { name: 'Teacher', slug: 'teacher' },
        { name: 'Student', slug: 'student' },
        { name: 'Parent', slug: 'parent' },
        { name: 'Accountant', slug: 'accountant' },
      ];

      const createdRoles = await Promise.all(
        defaultRoleSlugs.map((r) =>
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

      const adminRole = createdRoles.find((r) => r.slug === 'school_admin')!;

      // 3d. Assign all existing permissions to School Admin role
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

      // 3e. Create Subscription (14-day trial)
      const subscription = await tx.subscription.create({
        data: {
          schoolId: school.id,
          planId: plan.id,
          status: 'TRIALING',
          startDate: now,
          endDate: trialEnd,
          trialEndsAt: trialEnd,
          graceEndsAt: new Date(trialEnd.getTime() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      // 3f. Create SMS Wallet
      await tx.smsWallet.create({
        data: {
          schoolId: school.id,
          balance: 0,
        },
      });

      // 3g. Create Admin User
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

      // 3h. Link Admin User with School Admin Role
      await tx.userRole.create({
        data: {
          userId: adminUser.id,
          roleId: adminRole.id,
        },
      });

      // 3i. Generate Tokens & Session
      const tokens = this.generateTokens({
        userId: adminUser.id,
        schoolId: school.id,
        branchId: branch.id,
        email: adminUser.email,
        role: adminRole.slug,
        isSuperAdmin: false,
      });

      const sessionExpiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      await tx.userSession.create({
        data: {
          userId: adminUser.id,
          schoolId: school.id,
          token: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          ipAddress: meta?.ip,
          userAgent: meta?.userAgent,
          expiresAt: sessionExpiry,
        },
      });

      // Fetch features for plan
      const planFeatures = await tx.planFeature.findMany({
        where: { planId: plan.id },
      });

      return {
        tokens,
        school: {
          id: school.id,
          name: school.name,
          slug: school.slug,
        },
        user: {
          id: adminUser.id,
          email: adminUser.email,
          firstName: adminUser.firstName,
          lastName: adminUser.lastName,
          roles: [adminRole.slug],
        },
        subscription: {
          status: subscription.status,
          plan: plan.name,
          trialEndsAt: subscription.trialEndsAt,
        },
        features: planFeatures.map((f) => f.featureKey),
      };
    });
  }

  async login(dto: LoginDto, meta?: { ip?: string; userAgent?: string }) {
    let school = null;

    if (dto.schoolSlug) {
      school = await this.prisma.raw.school.findUnique({
        where: { slug: dto.schoolSlug },
      });
      if (!school) {
        throw new UnauthorizedException('School not found or invalid slug');
      }
    }

    const users = await this.prisma.raw.user.findMany({
      where: {
        email: dto.email,
        ...(school ? { schoolId: school.id } : {}),
      },
      include: {
        school: true,
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (users.length === 0) {
      throw new UnauthorizedException('Invalid email or password');
    }

    let validUser = null;
    for (const u of users) {
      const match = await bcrypt.compare(dto.password, u.passwordHash);
      if (match) {
        validUser = u;
        break;
      }
    }

    if (!validUser) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (validUser.status !== 'ACTIVE') {
      throw new ForbiddenException('User account is inactive or suspended');
    }

    if (validUser.isSuperAdmin) {
      const tokens = this.generateTokens({
        userId: validUser.id,
        schoolId: '',
        email: validUser.email,
        role: 'super_admin',
        isSuperAdmin: true,
      });

      const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await this.prisma.raw.userSession.create({
        data: {
          userId: validUser.id,
          schoolId: '',
          token: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          ipAddress: meta?.ip,
          userAgent: meta?.userAgent,
          expiresAt: sessionExpiry,
        },
      });

      return {
        tokens,
        user: {
          id: validUser.id,
          email: validUser.email,
          firstName: validUser.firstName,
          lastName: validUser.lastName,
          roles: ['super_admin'],
        },
        school: null,
        features: ['*'],
      };
    }

    if (!validUser.school || !validUser.schoolId) {
      throw new ForbiddenException(
        'User is not associated with any active school',
      );
    }

    if (!validUser.school.isActive) {
      throw new ForbiddenException('School account has been deactivated');
    }

    // Check subscription status
    const subscription = await this.prisma.raw.subscription.findFirst({
      where: { schoolId: validUser.schoolId },
      include: {
        plan: {
          include: {
            features: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (
      subscription &&
      (subscription.status === 'EXPIRED' ||
        subscription.status === 'CANCELLED')
    ) {
      throw new ForbiddenException(
        'School subscription has expired. Please contact administration.',
      );
    }

    const roles = validUser.userRoles.map((ur) => ur.role.slug);
    const primaryRole = roles[0] || 'user';

    const tokens = this.generateTokens({
      userId: validUser.id,
      schoolId: validUser.schoolId,
      branchId: validUser.branchId,
      email: validUser.email,
      role: primaryRole,
      isSuperAdmin: false,
    });

    // Create session
    const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.prisma.raw.userSession.create({
      data: {
        userId: validUser.id,
        schoolId: validUser.schoolId,
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
        expiresAt: sessionExpiry,
      },
    });

    // Update last login
    await this.prisma.raw.user.update({
      where: { id: validUser.id },
      data: { lastLoginAt: new Date() },
    });

    const features =
      subscription?.plan.features.map((f: { featureKey: string }) => f.featureKey) ?? [];

    return {
      tokens,
      user: {
        id: validUser.id,
        email: validUser.email,
        firstName: validUser.firstName,
        lastName: validUser.lastName,
        roles,
      },
      school: {
        id: validUser.school.id,
        name: validUser.school.name,
        slug: validUser.school.slug,
      },
      features,
    };
  }

  async refreshToken(
    dto: RefreshTokenDto,
    meta?: { ip?: string; userAgent?: string },
  ) {
    try {
      jwt.verify(dto.refreshToken, this.jwtRefreshSecret);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const session = await this.prisma.raw.userSession.findUnique({
      where: { refreshToken: dto.refreshToken },
      include: {
        user: {
          include: {
            userRoles: {
              include: {
                role: true,
              },
            },
          },
        },
      },
    });

    if (!session || session.isRevoked || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session is invalid or has expired');
    }

    const roles = session.user.userRoles.map((ur) => ur.role.slug);
    const primaryRole = roles[0] || 'user';

    const tokens = this.generateTokens({
      userId: session.userId,
      schoolId: session.schoolId,
      email: session.user.email,
      role: primaryRole,
      isSuperAdmin: false,
    });

    // Revoke old session and issue new session (rotation)
    await this.prisma.raw.userSession.update({
      where: { id: session.id },
      data: { isRevoked: true },
    });

    const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.prisma.raw.userSession.create({
      data: {
        userId: session.userId,
        schoolId: session.schoolId,
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
        expiresAt: sessionExpiry,
      },
    });

    return tokens;
  }

  async logout(userId: string, token: string) {
    await this.prisma.raw.userSession.updateMany({
      where: {
        userId,
        token,
      },
      data: {
        isRevoked: true,
      },
    });

    return { success: true, message: 'Logged out successfully' };
  }

  async getMe(userId: string, schoolId: string) {
    const user = await this.prisma.raw.user.findFirst({
      where: { id: userId, schoolId },
      include: {
        school: true,
        branch: true,
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    const subscription = await this.prisma.raw.subscription.findFirst({
      where: { schoolId },
      include: {
        plan: {
          include: {
            features: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const roles = user.userRoles.map((ur) => ur.role.slug);
    const permissions = new Set<string>();

    for (const ur of user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permissions.add(`${rp.permission.module}:${rp.permission.action}`);
      }
    }

    const features =
      subscription?.plan.features.map((f: { featureKey: string }) => f.featureKey) ?? [];

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        gender: user.gender,
        avatar: user.avatar,
        roles,
        permissions: Array.from(permissions),
      },
      school: user.school
        ? {
            id: user.school.id,
            name: user.school.name,
            slug: user.school.slug,
            subdomain: user.school.subdomain,
          }
        : null,
      branch: user.branch
        ? {
            id: user.branch.id,
            name: user.branch.name,
            code: user.branch.code,
          }
        : null,
      subscription: subscription
        ? {
            status: subscription.status,
            plan: subscription.plan.name,
            trialEndsAt: subscription.trialEndsAt,
            endDate: subscription.endDate,
          }
        : null,
      features,
    };
  }
}
