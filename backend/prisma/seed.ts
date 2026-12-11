import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { validateEnvironment } from '../src/core/config/env.schema.js';

// Dummy hash for local development testing (Password: "DemoPassword123!")
const DUMMY_DEV_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$y3rS9HYgDKDBpDqLeqkhOA$c5yWGkt9rBh2Js36tgljeI+G63Ewj/cfu3VkfuIFAbg';

async function main(): Promise<void> {
  // 1. Enforce Host Safety Guard: Refuse to seed unauthorized host
  const config = validateEnvironment(process.env);
  console.log(`[Seed] Environment verified for [${config.nodeEnv}]. Starting database seed...`);

  const dbUrl = config.databaseUrl.unwrap();
  const hasSsl = dbUrl.includes('sslmode=') || dbUrl.includes('ssl=true');
  const cleanUrl = dbUrl.replace(/[?&]sslmode=[^&]+/, '');
  const pool = new Pool({
    connectionString: cleanUrl,
    ssl: hasSsl ? { rejectUnauthorized: false } : undefined,
  });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({
    adapter,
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
      {
        code: 'academic.read',
        module: 'Academic Structure',
        description: 'View academic years, terms, levels, sections, subjects, and assignments',
      },
      {
        code: 'academic.manage',
        module: 'Academic Structure',
        description: 'Configure and manage academic structure, templates, and assignments',
      },
      {
        code: 'grading.read',
        module: 'Grading',
        description: 'View grade scales, policies, and calculation results',
      },
      {
        code: 'grading.manage',
        module: 'Grading',
        description: 'Configure and manage grade scales, versions, and grading policies',
      },
      {
        code: 'feeconfig.read',
        module: 'Fee Configuration',
        description: 'View fee heads, plans, installments, and discount rules',
      },
      {
        code: 'feeconfig.manage',
        module: 'Fee Configuration',
        description: 'Configure and manage fee structures, plans, discounts, and late fines',
      },
      {
        code: 'branding.read',
        module: 'Branding',
        description: 'View tenant branding, logos, colors, and header/footer configurations',
      },
      {
        code: 'branding.manage',
        module: 'Branding',
        description: 'Configure and update tenant branding, logo uploads, and document templates',
      },
      {
        code: 'pii.reveal',
        module: 'Security',
        description: 'Authorize decryption and unmasked viewing of sensitive PII (audited)',
      },
      {
        code: 'security.manage',
        module: 'Security',
        description: 'Manage security configurations and key rotation jobs',
      },
      {
        code: 'student.read',
        module: 'Students',
        description: 'View student profiles, enrollments, and academic history',
      },
      {
        code: 'student.create',
        module: 'Students',
        description: 'Admit and register new students',
      },
      {
        code: 'student.update',
        module: 'Students',
        description: 'Update student profiles and enrollment records',
      },
      {
        code: 'student.delete',
        module: 'Students',
        description: 'Soft-delete or deactivate student records',
      },
      {
        code: 'teacher.read',
        module: 'Teachers',
        description: 'View teacher directory and profiles',
      },
      {
        code: 'teacher.manage',
        module: 'Teachers',
        description: 'Create, update, and manage teacher profiles and assignments',
      },
      {
        code: 'guardian.read',
        module: 'Guardians',
        description: 'View guardian contact and relationship records',
      },
      {
        code: 'guardian.manage',
        module: 'Guardians',
        description: 'Create, update, and link guardians to students',
      },
      {
        code: 'import.read',
        module: 'Data Import',
        description: 'View import batches, dry-run reports, and download import templates',
      },
      {
        code: 'import.run',
        module: 'Data Import',
        description: 'Upload, validate, commit, and roll back bulk data import batches',
      },
      {
        code: 'admission.read',
        module: 'Admissions',
        description: 'View admission cycles, applications, test marks, and merit lists',
      },
      {
        code: 'admission.manage',
        module: 'Admissions',
        description: 'Configure admission cycles, rules, seats, fees, and freeze merit lists',
      },
      {
        code: 'admission.review',
        module: 'Admissions',
        description: 'Review applications, enter test marks, change workflow statuses',
      },
      {
        code: 'admission.enroll',
        module: 'Admissions',
        description: 'Finalize selection and enroll admitted candidates into students registry',
      },
      {
        code: 'notification.send',
        module: 'Notifications',
        description: 'Send manual and templated SMS and email notifications',
      },
      {
        code: 'notification.read',
        module: 'Notifications',
        description: 'View notification dispatch logs, delivery statuses, and templates',
      },
      {
        code: 'wallet.manage',
        module: 'Notifications',
        description: 'Manage SMS prepaid wallet balance, top-ups, and ledger',
      },
      {
        code: 'attendance.read',
        module: 'Attendance',
        description: 'View student and staff attendance records and reports',
      },
      {
        code: 'attendance.mark',
        module: 'Attendance',
        description: 'Mark daily/period attendance and scan attendance QR codes',
      },
      {
        code: 'attendance.override',
        module: 'Attendance',
        description: 'Override locked historical attendance records with audit reason',
      },
      {
        code: 'leave.request',
        module: 'Attendance',
        description: 'Submit staff leave requests and check leave balances',
      },
      {
        code: 'leave.approve',
        module: 'Attendance',
        description: 'Review and approve/reject staff leave requests',
      },
      {
        code: 'invoice.read',
        module: 'Finance',
        description: 'View student invoices, lines, and due amounts',
      },
      {
        code: 'invoice.generate',
        module: 'Finance',
        description: 'Generate bulk student invoices from fee plans',
      },
      {
        code: 'payment.collect',
        module: 'Finance',
        description: 'Collect manual fees, record payment allocations, and issue receipts',
      },
      {
        code: 'payment.refund',
        module: 'Finance',
        description: 'Request refunds or waivers for student invoices',
      },
      {
        code: 'payment.approve',
        module: 'Finance',
        description: 'Maker-checker approval for invoice waivers and fee refunds',
      },
      {
        code: 'ledger.read',
        module: 'Finance',
        description: 'View student ledger transactions and immutable audit entries',
      },
      {
        code: 'report.finance',
        module: 'Finance',
        description: 'View daily collection reports, cash-book closings, and defaulter lists',
      },
      {
        code: 'exam.manage',
        module: 'Exams',
        description: 'Configure and manage exams, schedules, and routines',
      },
      {
        code: 'marks.enter',
        module: 'Exams',
        description: 'Enter and update subject marks for assigned sections',
      },
      {
        code: 'marks.review',
        module: 'Exams',
        description: 'Review submitted marks and lock marks submissions',
      },
      {
        code: 'results.publish',
        module: 'Exams',
        description: 'Publish final calculated exam results to portal and generate tabulation',
      },
      {
        code: 'results.amend',
        module: 'Exams',
        description: 'Request or approve post-publication amendments to exam results',
      },
      {
        code: 'results.read',
        module: 'Exams',
        description: 'View published results, report cards, and student merit lists',
      },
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

    // 2.5 Seed Platform System Tenant (for platform-level operations and immutable platform audit logs)
    console.log('[Seed] Seeding Platform System Tenant (00000000-0000-0000-0000-000000000000)...');
    await prisma.tenant.upsert({
      where: { id: '00000000-0000-0000-0000-000000000000' },
      update: {
        name: 'Smart Campus Platform System',
        nameBn: 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম সিস্টেম',
        nameEn: 'Smart Campus Platform System',
        subdomain: 'platform-system',
        slug: 'platform-system',
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'PREMIUM',
        status: 'ACTIVE',
      },
      create: {
        id: '00000000-0000-0000-0000-000000000000',
        name: 'Smart Campus Platform System',
        nameBn: 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম সিস্টেম',
        nameEn: 'Smart Campus Platform System',
        subdomain: 'platform-system',
        slug: 'platform-system',
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'PREMIUM',
        status: 'ACTIVE',
      },
    });

    // 3. Seed Tenant 1: Dhaka Ideal Model School (School / Standard Tier)
    console.log('[Seed] Seeding Tenant 1: Dhaka Ideal Model School...');
    const tenant1 = await prisma.tenant.upsert({
      where: { slug: 'dhaka-ideal-school' },
      update: {
        name: 'Dhaka Ideal Model School',
        nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
        nameEn: 'Dhaka Ideal Model School',
        subdomain: 'dhaka-ideal-school',
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'STANDARD',
        status: 'ACTIVE',
      },
      create: {
        name: 'Dhaka Ideal Model School',
        nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
        nameEn: 'Dhaka Ideal Model School',
        subdomain: 'dhaka-ideal-school',
        slug: 'dhaka-ideal-school',
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'STANDARD',
        status: 'ACTIVE',
      },
    });

    // Branches for Tenant 1
    await prisma.branch.upsert({
      where: { tenantId_code: { tenantId: tenant1.id, code: 'MAIN' } },
      update: { isDefault: true, status: 'ACTIVE' },
      create: {
        tenantId: tenant1.id,
        nameBn: 'প্রধান ক্যাম্পাস',
        nameEn: 'Main Campus',
        code: 'MAIN',
        isDefault: true,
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
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant1.id,
        email: 'admin@dhaka-ideal.edu.bd',
        phone: '+8801700000001',
        fullName: 'Dr. Anisur Rahman',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    const t1Teacher = await prisma.user.upsert({
      where: {
        tenantId_email: { tenantId: tenant1.id, email: 'teacher.fatima@dhaka-ideal.edu.bd' },
      },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant1.id,
        email: 'teacher.fatima@dhaka-ideal.edu.bd',
        phone: '+8801700000002',
        fullName: 'Fatima Akhtar',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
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
    const existingAudit1 = await prisma.auditLog.findFirst({
      where: { tenantId: tenant1.id, action: 'TENANT_INITIALIZED' },
    });
    if (!existingAudit1) {
      await prisma.auditLog.create({
        data: {
          tenantId: tenant1.id,
          userId: t1Admin.id,
          action: 'TENANT_INITIALIZED',
          entityType: 'Tenant',
          entityId: tenant1.id,
          newValues: { name: tenant1.name, plan: tenant1.plan },
          ipAddress: '127.0.0.1',
          sequenceNumber: 1n,
          hash: 'genesis-t1',
        },
      });
    }

    // 4. Seed Tenant 2: Baitul Hikmah Madrasa (Madrasa / Premium Tier)
    console.log('[Seed] Seeding Tenant 2: Baitul Hikmah Madrasa...');
    const tenant2 = await prisma.tenant.upsert({
      where: { slug: 'baitul-hikmah-madrasa' },
      update: {
        name: 'Baitul Hikmah Madrasa',
        nameBn: 'বায়তুল হিকমাহ মাদ্রাসা',
        nameEn: 'Baitul Hikmah Madrasa',
        subdomain: 'baitul-hikmah-madrasa',
        institutionType: 'MADRASA',
        type: 'MADRASA',
        plan: 'PREMIUM',
        status: 'ACTIVE',
      },
      create: {
        name: 'Baitul Hikmah Madrasa',
        nameBn: 'বায়তুল হিকমাহ মাদ্রাসা',
        nameEn: 'Baitul Hikmah Madrasa',
        subdomain: 'baitul-hikmah-madrasa',
        slug: 'baitul-hikmah-madrasa',
        institutionType: 'MADRASA',
        type: 'MADRASA',
        plan: 'PREMIUM',
        status: 'ACTIVE',
      },
    });

    // Branches for Tenant 2
    await prisma.branch.upsert({
      where: { tenantId_code: { tenantId: tenant2.id, code: 'MAIN' } },
      update: { isDefault: true, status: 'ACTIVE' },
      create: {
        tenantId: tenant2.id,
        nameBn: 'প্রধান ক্যাম্পাস',
        nameEn: 'Main Campus',
        code: 'MAIN',
        isDefault: true,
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
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant2.id,
        email: 'principal@baitul-hikmah.edu.bd',
        phone: '+8801800000001',
        fullName: 'Maulana Abdul Quddus',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    const t2Teacher = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant2.id, email: 'qari.hasan@baitul-hikmah.edu.bd' } },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant2.id,
        email: 'qari.hasan@baitul-hikmah.edu.bd',
        phone: '+8801800000002',
        fullName: 'Qari Hasan Mahmud',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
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
    const existingAudit2 = await prisma.auditLog.findFirst({
      where: { tenantId: tenant2.id, action: 'TENANT_INITIALIZED' },
    });
    if (!existingAudit2) {
      await prisma.auditLog.create({
        data: {
          tenantId: tenant2.id,
          userId: t2Admin.id,
          action: 'TENANT_INITIALIZED',
          entityType: 'Tenant',
          entityId: tenant2.id,
          newValues: { name: tenant2.name, plan: tenant2.plan },
          ipAddress: '127.0.0.1',
          sequenceNumber: 1n,
          hash: 'genesis-t2',
        },
      });
    }

    // 5. Seed Tenant 3: Smart Campus Demo Sandbox (School / Standard Tier)
    console.log('[Seed] Seeding Tenant 3: Smart Campus Demo Sandbox (subdomain: demo)...');
    const tenant3 = await prisma.tenant.upsert({
      where: { slug: 'demo' },
      update: {
        name: 'Smart Campus Demo School',
        nameBn: 'স্মার্ট ক্যাম্পাস ডেমো স্কুল',
        nameEn: 'Smart Campus Demo School',
        subdomain: 'demo',
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'PREMIUM',
        status: 'ACTIVE',
        isDemo: true,
      },
      create: {
        name: 'Smart Campus Demo School',
        nameBn: 'স্মার্ট ক্যাম্পাস ডেমো স্কুল',
        nameEn: 'Smart Campus Demo School',
        subdomain: 'demo',
        slug: 'demo',
        institutionType: 'SCHOOL',
        type: 'SCHOOL',
        plan: 'PREMIUM',
        status: 'ACTIVE',
        isDemo: true,
      },
    });

    // Branches for Tenant 3
    await prisma.branch.upsert({
      where: { tenantId_code: { tenantId: tenant3.id, code: 'MAIN' } },
      update: { isDefault: true, status: 'ACTIVE' },
      create: {
        tenantId: tenant3.id,
        nameBn: 'প্রধান ক্যাম্পাস',
        nameEn: 'Main Campus',
        code: 'MAIN',
        isDefault: true,
        status: 'ACTIVE',
      },
    });

    // Roles for Tenant 3
    const t3AdminRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant3.id, name: 'ADMIN' } },
      update: {},
      create: {
        tenantId: tenant3.id,
        name: 'ADMIN',
        description: 'Principal and Super Administrator',
        isSystem: true,
      },
    });

    const t3TeacherRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant3.id, name: 'TEACHER' } },
      update: {},
      create: {
        tenantId: tenant3.id,
        name: 'TEACHER',
        description: 'Subject and Class Teacher',
        isSystem: true,
      },
    });

    const t3AccountantRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant3.id, name: 'ACCOUNTANT' } },
      update: {},
      create: {
        tenantId: tenant3.id,
        name: 'ACCOUNTANT',
        description: 'Finance and Cashier Officer',
        isSystem: true,
      },
    });

    const t3GuardianRole = await prisma.role.upsert({
      where: { tenantId_name: { tenantId: tenant3.id, name: 'GUARDIAN' } },
      update: {},
      create: {
        tenantId: tenant3.id,
        name: 'GUARDIAN',
        description: 'Student Guardian',
        isSystem: true,
      },
    });

    // Demo Users for Tenant 3
    const t3Principal = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant3.id, email: 'principal@demo.smartcampus.bd' } },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant3.id,
        email: 'principal@demo.smartcampus.bd',
        phone: '+8801900000001',
        fullName: 'Professor M. A. Rahman',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    const t3Teacher = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant3.id, email: 'teacher@demo.smartcampus.bd' } },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant3.id,
        email: 'teacher@demo.smartcampus.bd',
        phone: '+8801900000002',
        fullName: 'Rokeya Sultana',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    const t3Accountant = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant3.id, email: 'accountant@demo.smartcampus.bd' } },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant3.id,
        email: 'accountant@demo.smartcampus.bd',
        phone: '+8801900000003',
        fullName: 'Kamrul Hassan',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    const t3Guardian = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant3.id, email: 'guardian@demo.smartcampus.bd' } },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        tenantId: tenant3.id,
        email: 'guardian@demo.smartcampus.bd',
        phone: '+8801900000004',
        fullName: 'Zahirul Islam',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    // User Roles for Tenant 3
    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant3.id,
          userId: t3Principal.id,
          roleId: t3AdminRole.id,
        },
      },
      update: {},
      create: { tenantId: tenant3.id, userId: t3Principal.id, roleId: t3AdminRole.id },
    });

    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant3.id,
          userId: t3Teacher.id,
          roleId: t3TeacherRole.id,
        },
      },
      update: {},
      create: { tenantId: tenant3.id, userId: t3Teacher.id, roleId: t3TeacherRole.id },
    });

    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant3.id,
          userId: t3Accountant.id,
          roleId: t3AccountantRole.id,
        },
      },
      update: {},
      create: { tenantId: tenant3.id, userId: t3Accountant.id, roleId: t3AccountantRole.id },
    });

    await prisma.userRole.upsert({
      where: {
        tenantId_userId_roleId: {
          tenantId: tenant3.id,
          userId: t3Guardian.id,
          roleId: t3GuardianRole.id,
        },
      },
      update: {},
      create: { tenantId: tenant3.id, userId: t3Guardian.id, roleId: t3GuardianRole.id },
    });

    // 16. Seed Platform Super Administrator (Root & Developer Accounts)
    console.log('[Seed] Seeding platform super administrators...');
    await prisma.superAdmin.upsert({
      where: { email: 'root@smartcampus.gov.bd' },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        email: 'root@smartcampus.gov.bd',
        fullName: 'Platform Super Administrator',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
        status: 'ACTIVE',
      },
    });

    await prisma.superAdmin.upsert({
      where: { email: 'superadmin@gmail.com' },
      update: {
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
      create: {
        email: 'superadmin@gmail.com',
        fullName: 'Super Admin Operator',
        passwordHash: DUMMY_DEV_PASSWORD_HASH,
        twoFactorEnabled: false,
        twoFactorSecret: null,
        status: 'ACTIVE',
      },
    });

    // 17. Seed Subscription Plans, Versions, and Tenant Subscriptions
    const seededPlans = [
      {
        id: '00000000-0000-0000-0001-000000000001',
        verId: '00000000-0000-0000-0002-000000000001',
        tier: 'BASIC' as const,
        name: 'Basic Campus Plan',
        nameBn: 'বেসিক ক্যাম্পাস প্ল্যান',
        perStudent: 1500,
        minFee: 50000,
        discountBps: 1500,
        setupFee: 0,
        modules: ['HOMEWORK', 'LESSON_PLANS'],
      },
      {
        id: '00000000-0000-0000-0001-000000000002',
        verId: '00000000-0000-0000-0002-000000000002',
        tier: 'STANDARD' as const,
        name: 'Standard Campus Plan',
        nameBn: 'স্ট্যান্ডার্ড ক্যাম্পাস প্ল্যান',
        perStudent: 2500,
        minFee: 100000,
        discountBps: 1500,
        setupFee: 200000,
        modules: ['LMS', 'HOMEWORK', 'LESSON_PLANS', 'LIBRARY', 'INVENTORY', 'STATUTORY_REPORTS'],
      },
      {
        id: '00000000-0000-0000-0001-000000000003',
        verId: '00000000-0000-0000-0002-000000000003',
        tier: 'PREMIUM' as const,
        name: 'Premium Campus Plan',
        nameBn: 'প্রিমিয়াম ক্যাম্পাস প্ল্যান',
        perStudent: 4000,
        minFee: 200000,
        discountBps: 2000,
        setupFee: 500000,
        modules: ['FULL_ACCOUNTING', 'PAYROLL', 'LMS', 'ONLINE_EXAMS', 'LIBRARY', 'INVENTORY'],
      },
    ];

    for (const sp of seededPlans) {
      await prisma.subscriptionPlan.upsert({
        where: { tier: sp.tier },
        update: { name: sp.name, nameBn: sp.nameBn, isActive: true },
        create: { id: sp.id, tier: sp.tier, name: sp.name, nameBn: sp.nameBn, isActive: true },
      });
      await prisma.subscriptionPlanVersion.upsert({
        where: { planId_version: { planId: sp.id, version: 1 } },
        update: {},
        create: {
          id: sp.verId,
          planId: sp.id,
          version: 1,
          perStudentMonthlyPoisha: sp.perStudent,
          minimumMonthlyFeePoisha: sp.minFee,
          includedModules: sp.modules,
          annualDiscountBasisPoints: sp.discountBps,
          oneTimeSetupFeePoisha: sp.setupFee,
          trialPeriodDays: 14,
          isGrandfathered: false,
        },
      });
    }

    const periodStart = new Date();
    const periodEnd = new Date(periodStart);
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
    for (const t of [tenant1, tenant2, tenant3]) {
      const planVerId =
        t.plan === 'BASIC'
          ? '00000000-0000-0000-0002-000000000001'
          : t.plan === 'PREMIUM'
            ? '00000000-0000-0000-0002-000000000003'
            : '00000000-0000-0000-0002-000000000002';
      await prisma.tenantSubscription.upsert({
        where: { tenantId: t.id },
        update: {},
        create: {
          tenantId: t.id,
          planVersionId: planVerId,
          status: 'ACTIVE',
          billingCycle: 'MONTHLY',
          startDate: periodStart,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
        },
      });
    }

    console.log(
      '[Seed] Database seed completed successfully with tenants (dhaka-ideal-school, baitul-hikmah-madrasa, demo).',
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('[Seed] Database seed failed:', error);
  process.exit(1);
});
