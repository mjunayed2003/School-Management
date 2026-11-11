import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. Seed System Permissions
  const modules = [
    'students',
    'admissions',
    'attendance',
    'exams',
    'finance',
    'hr',
    'academic',
    'library',
    'transport',
    'hostel',
    'canteen',
    'reports',
    'settings',
    'users',
  ];

  const actions = ['view', 'create', 'edit', 'delete', 'export'];

  console.log('📌 Seeding permissions...');
  for (const mod of modules) {
    for (const act of actions) {
      await prisma.permission.upsert({
        where: {
          module_action: {
            module: mod,
            action: act,
          },
        },
        update: {},
        create: {
          module: mod,
          action: act,
          description: `Permission to ${act} in ${mod} module`,
        },
      });
    }
  }

  const allPermissions = await prisma.permission.findMany();
  console.log(`✅ Seeded ${allPermissions.length} system permissions`);

  // 2. Seed Subscription Plans & Features
  console.log('📌 Seeding subscription plans...');

  const basicFeatures = [
    'CORE_ACADEMIC',
    'MANUAL_ATTENDANCE',
    'BASIC_EXAM',
    'MANUAL_FEE',
    'STAFF_DIRECTORY',
    'NOTICE_BOARD',
    'SUBDOMAIN_PORTAL',
  ];

  const standardFeatures = [
    ...basicFeatures,
    'BULK_IMPORT',
    'TC_ID_CARD',
    'QR_ATTENDANCE',
    'CUSTOM_RUBRICS',
    'TABULATION',
    'ONLINE_PAYMENT',
    'AUTO_FINE',
    'LEAVE_MANAGEMENT',
    'BASIC_SALARY',
    'LIBRARY',
    'INVENTORY',
    'DYNAMIC_WEBSITE',
  ];

  const premiumFeatures = [
    ...standardFeatures,
    'ALUMNI',
    'CUSTOM_FIELDS',
    'BIOMETRIC_ATTENDANCE',
    'SEAT_PLAN',
    'ONLINE_MCQ_EXAM',
    'FULL_ACCOUNTING',
    'BALANCE_SHEET',
    'AUTOMATED_PAYROLL',
    'PROVIDENT_FUND',
    'TRANSPORT_GPS',
    'HOSTEL',
    'CUSTOM_DOMAIN',
    'MOBILE_APP',
    'AI_GENERATOR',
    'AI_LESSON_GENERATOR',
  ];

  const enterpriseFeatures = [
    ...premiumFeatures,
    'MULTI_BRANCH',
    'FACE_RECOGNITION',
    'CUSTOM_BOARD_MARKSHEET',
    'CUSTOM_ERP_INTEGRATION',
    'TAX_CALCULATION',
    'PERFORMANCE_REVIEW',
    'CASHLESS_CANTEEN',
    'WHITE_LABEL_APP',
    'AI_RISK_PREDICTOR',
    'AI_PARENT_BOT',
  ];

  const plansData = [
    {
      name: 'Basic Plan',
      slug: 'basic',
      description: 'Ideal for small schools and kindergartens up to 300 students',
      studentLimit: 300,
      monthlyPrice: 999.0,
      annualPrice: 9990.0,
      sortOrder: 1,
      features: basicFeatures,
    },
    {
      name: 'Standard Plan',
      slug: 'standard',
      description: 'Best for medium-sized secondary schools up to 1,000 students',
      studentLimit: 1000,
      monthlyPrice: 2499.0,
      annualPrice: 24990.0,
      sortOrder: 2,
      features: standardFeatures,
    },
    {
      name: 'Premium Plan',
      slug: 'premium',
      description: 'Full-featured system for colleges & high schools up to 3,000 students with AI and Biometrics',
      studentLimit: 3000,
      monthlyPrice: 4999.0,
      annualPrice: 49990.0,
      sortOrder: 3,
      features: premiumFeatures,
    },
    {
      name: 'Enterprise Plan',
      slug: 'enterprise',
      description: 'Unlimited multi-branch institutions, custom ERP integration & white-label apps',
      studentLimit: 999999,
      monthlyPrice: 9999.0,
      annualPrice: 99990.0,
      sortOrder: 4,
      features: enterpriseFeatures,
    },
  ];

  for (const p of plansData) {
    const plan = await prisma.plan.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        description: p.description,
        studentLimit: p.studentLimit,
        monthlyPrice: p.monthlyPrice,
        annualPrice: p.annualPrice,
        sortOrder: p.sortOrder,
      },
      create: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        studentLimit: p.studentLimit,
        monthlyPrice: p.monthlyPrice,
        annualPrice: p.annualPrice,
        sortOrder: p.sortOrder,
      },
    });

    for (const fKey of p.features) {
      await prisma.planFeature.upsert({
        where: {
          planId_featureKey: {
            planId: plan.id,
            featureKey: fKey,
          },
        },
        update: {},
        create: {
          planId: plan.id,
          featureKey: fKey,
        },
      });
    }
  }

  console.log('✅ Seeded 4 subscription plans with complete feature sets');

  // 3. Seed Demo School
  console.log('📌 Seeding demo school...');
  const demoSlug = 'demo';
  const premiumPlan = await prisma.plan.findUniqueOrThrow({
    where: { slug: 'premium' },
  });

  const demoSchool = await prisma.school.upsert({
    where: { slug: demoSlug },
    update: {},
    create: {
      name: 'Demo Model School & College',
      slug: demoSlug,
      subdomain: demoSlug,
      address: 'House 12, Road 4, Dhanmondi, Dhaka - 1205',
      phone: '+8801700000000',
      email: 'info@demo.school',
      website: 'https://demo.school.bd',
      establishedYear: 2010,
    },
  });

  // Default branch
  const demoBranch = await prisma.branch.upsert({
    where: {
      schoolId_code: {
        schoolId: demoSchool.id,
        code: 'MAIN',
      },
    },
    update: {},
    create: {
      schoolId: demoSchool.id,
      name: 'Main Campus',
      code: 'MAIN',
      address: 'Dhanmondi, Dhaka',
      phone: '+8801700000000',
      isDefault: true,
    },
  });

  // Default roles
  const roles = [
    { name: 'School Admin', slug: 'school_admin' },
    { name: 'Teacher', slug: 'teacher' },
    { name: 'Student', slug: 'student' },
    { name: 'Parent', slug: 'parent' },
    { name: 'Accountant', slug: 'accountant' },
  ];

  const createdRolesMap = new Map<string, string>();
  for (const r of roles) {
    const roleRecord = await prisma.role.upsert({
      where: {
        schoolId_slug: {
          schoolId: demoSchool.id,
          slug: r.slug,
        },
      },
      update: {},
      create: {
        schoolId: demoSchool.id,
        name: r.name,
        slug: r.slug,
        isSystem: true,
      },
    });
    createdRolesMap.set(r.slug, roleRecord.id);
  }

  // Assign ALL permissions to school_admin role
  const adminRoleId = createdRolesMap.get('school_admin')!;
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRoleId,
          permissionId: perm.id,
        },
      },
      update: {},
      create: {
        roleId: adminRoleId,
        permissionId: perm.id,
      },
    });
  }

  // Seed demo admin user
  const adminEmail = 'admin@demo.school';
  const passwordHash = await bcrypt.hash('Demo@12345', 12);

  const demoUser = await prisma.user.upsert({
    where: {
      schoolId_email: {
        schoolId: demoSchool.id,
        email: adminEmail,
      },
    },
    update: {
      passwordHash,
    },
    create: {
      schoolId: demoSchool.id,
      branchId: demoBranch.id,
      email: adminEmail,
      passwordHash,
      firstName: 'Demo',
      lastName: 'Administrator',
      phone: '+8801700000000',
      status: 'ACTIVE',
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: demoUser.id,
        roleId: adminRoleId,
      },
    },
    update: {},
    create: {
      userId: demoUser.id,
      roleId: adminRoleId,
    },
  });

  // Seed active subscription (Premium 14-day trial)
  const now = new Date();
  const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const existingSubscription = await prisma.subscription.findFirst({
    where: { schoolId: demoSchool.id },
  });

  if (!existingSubscription) {
    await prisma.subscription.create({
      data: {
        schoolId: demoSchool.id,
        planId: premiumPlan.id,
        status: 'TRIALING',
        startDate: now,
        endDate: trialEnd,
        trialEndsAt: trialEnd,
        graceEndsAt: new Date(trialEnd.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // Seed SMS Wallet
  await prisma.smsWallet.upsert({
    where: { schoolId: demoSchool.id },
    update: {},
    create: {
      schoolId: demoSchool.id,
      balance: 100,
    },
  });

  console.log('✅ Seeded demo school with admin (admin@demo.school / Demo@12345)');

  // 4. Seed Platform Super Admin
  console.log('📌 Seeding Platform Super Admin...');
  const superAdminEmail = 'superadmin@yoursaas.com';
  const superAdminPassHash = await bcrypt.hash('SuperAdmin@12345', 12);

  const existingSuperAdmin = await prisma.user.findFirst({
    where: { email: superAdminEmail, isSuperAdmin: true },
  });

  if (existingSuperAdmin) {
    await prisma.user.update({
      where: { id: existingSuperAdmin.id },
      data: { passwordHash: superAdminPassHash },
    });
  } else {
    await prisma.user.create({
      data: {
        email: superAdminEmail,
        passwordHash: superAdminPassHash,
        firstName: 'Master',
        lastName: 'SuperAdmin',
        isSuperAdmin: true,
        status: 'ACTIVE',
      },
    });
  }
  console.log('✅ Seeded Super Admin: superadmin@yoursaas.com / SuperAdmin@12345');

  // 5. Seed Global System Settings
  console.log('📌 Seeding Global System Settings...');
  const settingsData = [
    {
      key: 'sms_gateway',
      category: 'SMS',
      value: {
        provider: 'greenweb',
        apiKey: 'gw_sandbox_token_12345',
        senderId: 'SCHOOL',
        apiUrl: 'http://api.greenweb.com.bd/api.php',
      },
    },
    {
      key: 'email_gateway',
      category: 'EMAIL',
      value: {
        provider: 'smtp',
        host: 'smtp.mailtrap.io',
        port: 587,
        user: 'sandbox_user',
        pass: 'sandbox_pass',
        from: 'no-reply@yoursaas.com',
      },
    },
    {
      key: 'payment_gateway',
      category: 'PAYMENT',
      value: {
        provider: 'bkash',
        appKey: 'bkash_app_key_sandbox',
        appSecret: 'bkash_app_secret_sandbox',
        isSandbox: true,
      },
    },
  ];

  for (const s of settingsData) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: { value: s.value, category: s.category },
      create: { key: s.key, value: s.value, category: s.category },
    });
  }
  console.log('✅ Seeded master SMS, Email, and Payment Gateway configurations');

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

