import { PrismaClient } from '@prisma/client';
import { validateEnvironment } from '../src/core/config/env.schema.js';

// Dummy hash for local development testing (Password: "DemoPassword123!")
const DUMMY_DEV_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$dummy_dev_argon2id_hash_never_use_in_prod';

async function main(): Promise<void> {
  // 1. Enforce Host Safety Guard: Refuse to seed unauthorized host
  const config = validateEnvironment(process.env);
  console.log(`[Seed] Environment verified for [${config.nodeEnv}]. Starting database seed...`);

  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: config.databaseUrl.unwrap(),
      },
    },
  });

  try {
    await prisma.$connect();

    // 2. Seed Master Platform Permissions
    console.log('[Seed] Seeding platform permissions...');
    const permissions = [
      {
        code: 'students:read',
        module: 'Student Information',
        description: 'View student profiles',
      },
      {
        code: 'students:write',
        module: 'Student Information',
        description: 'Create and edit student profiles',
      },
      { code: 'attendance:mark', module: 'Attendance', description: 'Take student attendance' },
      { code: 'attendance:view', module: 'Attendance', description: 'View attendance records' },
      {
        code: 'fees:collect',
        module: 'Fees and Finance',
        description: 'Collect student tuition fees',
      },
      { code: 'fees:view', module: 'Fees and Finance', description: 'View financial fee reports' },
    ];

    const permissionRecords = [];
    for (const p of permissions) {
      const record = await prisma.permission.upsert({
        where: { code: p.code },
        update: {},
        create: {
          code: p.code,
          module: p.module,
          description: p.description,
        },
      });
      permissionRecords.push(record);
    }

    // 3. Seed Tenant 1: Dhaka Ideal Model School (School / Standard Tier)
    console.log('[Seed] Seeding Tenant 1: Dhaka Ideal Model School...');
    const tenant1 = await prisma.tenant.upsert({
      where: { slug: 'dhaka-ideal-school' },
      update: {},
      create: {
        name: 'Dhaka Ideal Model School',
        slug: 'dhaka-ideal-school',
        type: 'SCHOOL',
        plan: 'STANDARD',
        status: 'ACTIVE',
      },
    });

    // Roles for Tenant 1
    const t1AdminRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant1.id, name: 'ADMIN' } },
      update: {},
      create: {
        tenantId: tenant1.id,
        name: 'ADMIN',
        description: 'Institutional Administrator',
        isSystem: true,
      },
    });

    const t1TeacherRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant1.id, name: 'TEACHER' } },
      update: {},
      create: {
        tenantId: tenant1.id,
        name: 'TEACHER',
        description: 'Subject and Class Teacher',
        isSystem: true,
      },
    });

    // Users for Tenant 1
    const t1Admin = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant1.id, email: 'admin@dhaka-ideal.edu.bd' } },
      update: {},
      create: {
        tenantId: tenant1.id,
        email: 'admin@dhaka-ideal.edu.bd',
        phone: '+8801700000001',
        fullName: 'Dr. Anisur Rahman',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: true,
      },
    });

    const t1Teacher = await prisma.user.upsert({
      where: {
        tenantId_email: { tenantId: tenant1.id, email: 'teacher.fatima@dhaka-ideal.edu.bd' },
      },
      update: {},
      create: {
        tenantId: tenant1.id,
        email: 'teacher.fatima@dhaka-ideal.edu.bd',
        phone: '+8801700000002',
        fullName: 'Fatima Akhtar',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
      },
    });

    // User Roles for Tenant 1
    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant1.id,
          userId: t1Admin.id,
          roleId: t1AdminRole.id,
        },
      },
      update: {},
      create: {
        tenantId: tenant1.id,
        userId: t1Admin.id,
        roleId: t1AdminRole.id,
      },
    });

    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant1.id,
          userId: t1Teacher.id,
          roleId: t1TeacherRole.id,
        },
      },
      update: {},
      create: {
        tenantId: tenant1.id,
        userId: t1Teacher.id,
        roleId: t1TeacherRole.id,
      },
    });

    // Audit Log for Tenant 1
    await prisma.auditLog.create({
      data: {
        tenantId: tenant1.id,
        userId: t1Admin.id,
        action: 'TENANT_INITIALIZED',
        entityType: 'Tenant',
        entityId: tenant1.id,
        newValues: { name: tenant1.name, plan: tenant1.plan },
        ipAddress: '127.0.0.1',
      },
    });

    // 4. Seed Tenant 2: Baitul Hikmah Madrasa (Madrasa / Premium Tier)
    console.log('[Seed] Seeding Tenant 2: Baitul Hikmah Madrasa...');
    const tenant2 = await prisma.tenant.upsert({
      where: { slug: 'baitul-hikmah-madrasa' },
      update: {},
      create: {
        name: 'Baitul Hikmah Madrasa',
        slug: 'baitul-hikmah-madrasa',
        type: 'MADRASA',
        plan: 'PREMIUM',
        status: 'ACTIVE',
      },
    });

    // Roles for Tenant 2
    const t2AdminRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant2.id, name: 'ADMIN' } },
      update: {},
      create: {
        tenantId: tenant2.id,
        name: 'ADMIN',
        description: 'Madrasa Principal / Muhtamim',
        isSystem: true,
      },
    });

    const t2TeacherRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant2.id, name: 'TEACHER' } },
      update: {},
      create: {
        tenantId: tenant2.id,
        name: 'TEACHER',
        description: 'Ustad / Teacher',
        isSystem: true,
      },
    });

    // Users for Tenant 2
    const t2Admin = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant2.id, email: 'principal@baitul-hikmah.edu.bd' } },
      update: {},
      create: {
        tenantId: tenant2.id,
        email: 'principal@baitul-hikmah.edu.bd',
        phone: '+8801800000001',
        fullName: 'Maulana Abdul Quddus',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: true,
      },
    });

    const t2Teacher = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant2.id, email: 'qari.hasan@baitul-hikmah.edu.bd' } },
      update: {},
      create: {
        tenantId: tenant2.id,
        email: 'qari.hasan@baitul-hikmah.edu.bd',
        phone: '+8801800000002',
        fullName: 'Qari Hasan Mahmud',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
      },
    });

    // User Roles for Tenant 2
    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant2.id,
          userId: t2Admin.id,
          roleId: t2AdminRole.id,
        },
      },
      update: {},
      create: {
        tenantId: tenant2.id,
        userId: t2Admin.id,
        roleId: t2AdminRole.id,
      },
    });

    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant2.id,
          userId: t2Teacher.id,
          roleId: t2TeacherRole.id,
        },
      },
      update: {},
      create: {
        tenantId: tenant2.id,
        userId: t2Teacher.id,
        roleId: t2TeacherRole.id,
      },
    });

    // Audit Log for Tenant 2
    await prisma.auditLog.create({
      data: {
        tenantId: tenant2.id,
        userId: t2Admin.id,
        action: 'TENANT_INITIALIZED',
        entityType: 'Tenant',
        entityId: tenant2.id,
        newValues: { name: tenant2.name, plan: tenant2.plan },
        ipAddress: '127.0.0.1',
      },
    });

    console.log(
      '[Seed] Database seed completed successfully with two fake tenants and dummy data.',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('[Seed] Database seed failed:', error);
  process.exit(1);
});
