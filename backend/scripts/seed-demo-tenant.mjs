import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const DEMO_SLUG = 'demo';
const DEMO_EMAIL_DOMAIN = 'demo.softdhara.com';

const DEMO_USERS = [
  {
    role: 'ADMIN',
    roleDescription: 'Principal and Super Administrator',
    email: `principal@${DEMO_EMAIL_DOMAIN}`,
    phone: '+8801900000001',
    fullName: 'Professor M. A. Rahman',
  },
  {
    role: 'TEACHER',
    roleDescription: 'Subject and Class Teacher',
    email: `teacher@${DEMO_EMAIL_DOMAIN}`,
    phone: '+8801900000002',
    fullName: 'Rokeya Sultana',
  },
  {
    role: 'ACCOUNTANT',
    roleDescription: 'Finance and Cashier Officer',
    email: `accountant@${DEMO_EMAIL_DOMAIN}`,
    phone: '+8801900000003',
    fullName: 'Kamrul Hassan',
  },
  {
    role: 'GUARDIAN',
    roleDescription: 'Student Guardian',
    email: `guardian@${DEMO_EMAIL_DOMAIN}`,
    phone: '+8801900000004',
    fullName: 'Zahirul Islam',
  },
];

async function main() {
  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL (or DIRECT_URL) is required to seed the demo tenant.');
  }

  const hasSsl = dbUrl.includes('sslmode=') || dbUrl.includes('ssl=true');
  const cleanUrl = dbUrl.replace(/[?&]sslmode=[^&]+/, '');
  const pool = new Pool({
    connectionString: cleanUrl,
    ssl: hasSsl ? { rejectUnauthorized: false } : undefined,
  });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.$connect();

    // Generate a random unguessable password hash so direct password login is never possible
    // with a known/hardcoded password; visitors use passwordless demo-login on demo.softdhara.com.
    const randomPassword = randomBytes(32).toString('base64url');
    const passwordHash = await argon2.hash(randomPassword, { type: argon2.argon2id });

    // Safety check: refuse to modify a real production tenant if one somehow uses slug "demo".
    const existing = await prisma.tenant.findUnique({
      where: { slug: DEMO_SLUG },
      select: { id: true, isDemo: true },
    });
    if (existing && !existing.isDemo) {
      throw new Error(
        `Refusing to seed: existing tenant with slug "${DEMO_SLUG}" is not marked isDemo=true.`,
      );
    }

    const tenant = await prisma.tenant.upsert({
      where: { slug: DEMO_SLUG },
      update: {
        subdomain: DEMO_SLUG,
        status: 'ACTIVE',
        isDemo: true,
      },
      create: {
        name: 'Smart Campus Demo School',
        nameBn: 'স্মার্ট ক্যাম্পাস ডেমো স্কুল',
        nameEn: 'Smart Campus Demo School',
        subdomain: DEMO_SLUG,
        slug: DEMO_SLUG,
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'PREMIUM',
        status: 'ACTIVE',
        isDemo: true,
      },
    });

    // Run all tenant-scoped inserts inside a transaction with app.tenant_id set (RLS-safe).
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenant.id}, true)`;

      await tx.branch.upsert({
        where: { tenantId_code: { tenantId: tenant.id, code: 'MAIN' } },
        update: { isDefault: true, status: 'ACTIVE' },
        create: {
          tenantId: tenant.id,
          nameBn: 'প্রধান ক্যাম্পাস',
          nameEn: 'Main Campus',
          code: 'MAIN',
          isDefault: true,
          status: 'ACTIVE',
        },
      });

      const allPermissions = await tx.permission.findMany({
        select: { id: true, code: true },
      });

      for (const entry of DEMO_USERS) {
        const role = await tx.role.upsert({
          where: { tenantId_name: { tenantId: tenant.id, name: entry.role } },
          update: {},
          create: {
            tenantId: tenant.id,
            name: entry.role,
            description: entry.roleDescription,
            isSystem: true,
          },
        });

        // Grant all catalog permissions to the demo ADMIN role if permissions are seeded.
        if (entry.role === 'ADMIN' && allPermissions.length > 0) {
          for (const perm of allPermissions) {
            await tx.rolePermission.upsert({
              where: {
                tenantId_roleId_permissionId: {
                  tenantId: tenant.id,
                  roleId: role.id,
                  permissionId: perm.id,
                },
              },
              update: {},
              create: {
                tenantId: tenant.id,
                roleId: role.id,
                permissionId: perm.id,
              },
            });
          }
        }

        const user = await tx.user.upsert({
          where: { tenantId_email: { tenantId: tenant.id, email: entry.email } },
          update: {
            status: 'ACTIVE',
            twoFactorEnabled: false,
            twoFactorSecret: null,
          },
          create: {
            tenantId: tenant.id,
            email: entry.email,
            phone: entry.phone,
            fullName: entry.fullName,
            passwordHash,
            status: 'ACTIVE',
            twoFactorEnabled: false,
            twoFactorSecret: null,
          },
        });

        await tx.userRole.upsert({
          where: {
            tenantId_userId_roleId: {
              tenantId: tenant.id,
              userId: user.id,
              roleId: role.id,
            },
          },
          update: {},
          create: {
            tenantId: tenant.id,
            userId: user.id,
            roleId: role.id,
          },
        });
      }
    });

    console.log(
      `[DemoSeed] Demo tenant "${DEMO_SLUG}" (${tenant.id}) and 4 sandbox accounts are ready.`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[DemoSeed] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
