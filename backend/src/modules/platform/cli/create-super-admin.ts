import crypto from 'node:crypto';
import readline from 'node:readline';
import argon2 from 'argon2';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  ARGON2_CONFIG,
  COMMON_PASSWORDS_BLOCKLIST,
  PASSWORD_POLICY,
} from '../../auth/auth.constants.js';
import { TotpService } from '../../auth/totp.service.js';

function askQuestion(rl: readline.Interface, query: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(query, (answer) => resolve(answer.trim()));
  });
}

function validatePassword(password: string, email: string, fullName: string): string[] {
  const errors: string[] = [];

  if (password.length < PASSWORD_POLICY.MIN_LENGTH) {
    errors.push(`Password must be at least ${PASSWORD_POLICY.MIN_LENGTH} characters long`);
  }

  const normalized = password.toLowerCase();
  for (const common of COMMON_PASSWORDS_BLOCKLIST) {
    if (normalized === common || normalized.includes(common)) {
      errors.push('Password contains a commonly used, insecure pattern');
      break;
    }
  }

  if (email && email.includes('@')) {
    const localPart = email.split('@')[0]?.toLowerCase();
    if (localPart && localPart.length >= 3 && normalized.includes(localPart)) {
      errors.push('Password must not contain parts of your email address');
    }
  }

  if (fullName && fullName.length >= 3) {
    const nameWords = fullName
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    for (const word of nameWords) {
      if (normalized.includes(word)) {
        errors.push('Password must not contain parts of your name');
        break;
      }
    }
  }

  return errors;
}

function encryptSecret(plaintext: string, encryptionKeyHex: string): string {
  const key = Buffer.from(encryptionKeyHex, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${ciphertext.toString('hex')}`;
}

export async function createSuperAdminCli(options?: {
  email?: string;
  fullName?: string;
  password?: string;
  autoApprove?: boolean;
}): Promise<{ id: string; email: string; otpauthUri: string; secret: string }> {
  const configService = new ConfigService();
  const tenantDb = new TenantDbService(configService);
  await tenantDb.onModuleInit();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log('\n======================================================');
    console.log('   SMART CAMPUS PLATFORM - SUPER ADMIN BOOTSTRAP CLI  ');
    console.log('======================================================\n');
    console.log('[SECURITY] Super admins have unrestricted platform access.');
    console.log('[SECURITY] TOTP 2FA secret generated (default disabled; can be enabled in settings).\n');

    const email = options?.email ?? (await askQuestion(rl, 'Enter Super Admin Email: '));
    if (!email || !email.includes('@')) {
      throw new Error('Valid email address is required');
    }

    const fullName = options?.fullName ?? (await askQuestion(rl, 'Enter Full Name: '));
    if (!fullName || fullName.length < 2) {
      throw new Error('Full name is required (min 2 characters)');
    }

    const password = options?.password ?? (await askQuestion(rl, 'Enter Super Admin Password: '));
    const errors = validatePassword(password, email, fullName);
    if (errors.length > 0) {
      throw new Error(`Password policy violation:\n  - ${errors.join('\n  - ')}`);
    }

    return await tenantDb.runPlatform(
      { reason: 'CLI Bootstrap Super Admin', actorId: 'cli:bootstrap' },
      async (tx) => {
        // 1. Check existing super admin
        const existing = await tx.superAdmin.findUnique({
          where: { email: email.toLowerCase() },
        });

        // 2. Hash Password with Argon2id
        console.log('\n[Argon2id] Hashing password...');
        const passwordHash = await argon2.hash(password, {
          type: argon2.argon2id,
          memoryCost: ARGON2_CONFIG.memoryCost,
          timeCost: ARGON2_CONFIG.timeCost,
          parallelism: ARGON2_CONFIG.parallelism,
        });

        // 3. Generate TOTP Secret (Base32)
        const totpService = new TotpService();
        const plainSecret = totpService.generateSecret();
        const otpauthUri = totpService.getOtpauthUri(plainSecret, email, 'SmartCampus Platform');

        // 4. Encrypt TOTP Secret at application layer
        const encryptionKeyHex = configService.get('encryptionKey').unwrap();
        const encryptedSecret = encryptSecret(plainSecret, encryptionKeyHex);

        if (existing) {
          console.log(
            `\n[UPDATE] Super admin '${email}' already exists. Updating password and regenerating TOTP 2FA secret...`,
          );
          const superAdmin = await tx.superAdmin.update({
            where: { email: email.toLowerCase() },
            data: {
              passwordHash,
              fullName,
              twoFactorEnabled: false,
              twoFactorSecret: encryptedSecret,
              twoFactorLastStep: null,
              status: 'ACTIVE',
            },
          });

          console.log('\n✅ Super admin updated successfully!');
          console.log(`   ID:    ${superAdmin.id}`);
          console.log(`   Email: ${superAdmin.email}`);
          console.log('\n------------------------------------------------------');
          console.log('   UPDATED TWO-FACTOR AUTHENTICATION SETUP');
          console.log('------------------------------------------------------');
          console.log(`TOTP Secret (Base32): ${plainSecret}`);
          console.log(`OTPAuth URI:          ${otpauthUri}`);
          console.log(
            '\nImport this secret into your Authenticator app (Google Authenticator, Bitwarden, etc.)',
          );
          console.log('Save it securely now. It will never be shown again.\n');

          return {
            id: superAdmin.id,
            email: superAdmin.email,
            otpauthUri,
            secret: plainSecret,
          };
        }

        // 5. Persist SuperAdmin
        const superAdmin = await tx.superAdmin.create({
          data: {
            email: email.toLowerCase(),
            passwordHash,
            fullName,
            twoFactorEnabled: false,
            twoFactorSecret: encryptedSecret,
            status: 'ACTIVE',
          },
        });

        console.log('\n✅ Super admin created successfully!');
        console.log(`   ID:    ${superAdmin.id}`);
        console.log(`   Email: ${superAdmin.email}`);
        console.log('\n------------------------------------------------------');
        console.log('   MANDATORY TWO-FACTOR AUTHENTICATION SETUP');
        console.log('------------------------------------------------------');
        console.log(`TOTP Secret (Base32): ${plainSecret}`);
        console.log(`OTPAuth URI:          ${otpauthUri}`);
        console.log(
          '\nImport this secret into your Authenticator app (Google Authenticator, Bitwarden, etc.)',
        );
        console.log('Save it securely now. It will never be shown again.\n');

        return {
          id: superAdmin.id,
          email: superAdmin.email,
          otpauthUri,
          secret: plainSecret,
        };
      },
    );
  } finally {
    rl.close();
    await tenantDb.onModuleDestroy();
  }
}

// Allow direct execution from command line
if (
  process.argv[1]?.endsWith('create-super-admin.ts') ||
  process.argv[1]?.endsWith('create-super-admin.js')
) {
  createSuperAdminCli().catch((err) => {
    console.error(`\n❌ Error: ${err.message}`);
    process.exit(1);
  });
}
