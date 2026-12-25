import { z } from 'zod';
import { normalizePhoneNumber } from '../../../core/security/field-encryption/blind-index.js';

const BD_MOBILE_REGEX = /^01[3-9]\d{8}$/;

export function isValidBangladeshiPhone(value: string): boolean {
  const normalized = normalizePhoneNumber(value);
  return BD_MOBILE_REGEX.test(normalized);
}

export const loginSchema = z
  .object({
    email: z.string().trim().max(255).optional(),
    identifier: z.string().trim().max(255).optional(),
    phone: z.string().trim().max(30).optional(),
    password: z.string().min(1, 'Password is required'),
    twoFactorCode: z.string().optional(),
    code: z.string().optional(),
  })
  .strict()
  .transform((data) => {
    const rawIdentifier = (data.identifier || data.phone || data.email || '').trim();
    const lowerIdentifier = rawIdentifier.toLowerCase();
    const isEmail = z.string().email().safeParse(lowerIdentifier).success;
    const normalizedPhone = isEmail ? '' : normalizePhoneNumber(rawIdentifier);
    const isPhone = !isEmail && BD_MOBILE_REGEX.test(normalizedPhone);

    const identifierType: 'email' | 'phone' = isPhone ? 'phone' : 'email';
    const canonicalIdentifier = isPhone ? normalizedPhone : lowerIdentifier;

    const result: {
      email: string;
      identifier?: string;
      identifierType?: 'email' | 'phone';
      phone?: string;
      password: string;
      twoFactorCode?: string;
    } = {
      email: canonicalIdentifier,
      identifier: canonicalIdentifier,
      identifierType,
      password: data.password,
    };

    if (isPhone) {
      result.phone = normalizedPhone;
    }

    const code = (data.twoFactorCode || data.code || '').trim();
    if (code) {
      result.twoFactorCode = code;
    }
    return result;
  })
  .refine(
    (data) => {
      if (data.identifierType === 'phone') {
        return Boolean(data.phone && BD_MOBILE_REGEX.test(data.phone));
      }
      return Boolean(data.email && z.string().email().safeParse(data.email).success);
    },
    {
      message: 'Valid email address or Bangladeshi mobile number (01XXXXXXXXX) is required',
      path: ['email'],
    },
  );

export const createInvitationSchema = z
  .object({
    email: z.string().email('Invalid email address format').toLowerCase().trim(),
    roleId: z.string().uuid('Invalid role ID format').optional(),
    role: z.string().min(2).max(50).trim().optional(),
    phone: z.string().max(30).optional(),
  })
  .refine((data) => Boolean(data.roleId || data.role), {
    message: 'Either roleId or role name must be provided',
    path: ['role'],
  });

export const acceptInvitationSchema = z.object({
  token: z.string().min(32, 'Invalid or malformed invitation token').trim(),
  password: z.string().min(10, 'Password must be at least 10 characters long'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters long').trim(),
  phone: z.string().optional(),
});

export const requestPasswordResetSchema = z
  .object({
    identifier: z.string().trim().optional(),
    email: z.string().trim().optional(),
    phone: z.string().trim().optional(),
  })
  .strict()
  .transform((data) => {
    const raw = (data.identifier || data.email || data.phone || '').trim();
    const isEmail = z.string().email().safeParse(raw.toLowerCase()).success;
    const normalizedLocalPhone = isEmail ? '' : normalizePhoneNumber(raw);
    const isPhone = !isEmail && BD_MOBILE_REGEX.test(normalizedLocalPhone);
    const normalizedPhone = isPhone ? `+88${normalizedLocalPhone}` : undefined;

    const result: {
      identifier: string;
      channel: 'phone' | 'email';
      email?: string;
      phone?: string;
    } = {
      identifier: isPhone ? normalizedPhone! : raw.toLowerCase(),
      channel: isPhone ? 'phone' : 'email',
    };
    if (isPhone && normalizedPhone) {
      result.phone = normalizedPhone;
    } else {
      result.email = raw.toLowerCase();
    }
    return result;
  })
  .refine(
    (data) => {
      if (data.channel === 'phone') {
        return Boolean(data.phone && isValidBangladeshiPhone(data.phone));
      }
      return Boolean(data.email && z.string().email().safeParse(data.email).success);
    },
    {
      message: 'Valid email address or Bangladeshi mobile number (01XXXXXXXXX) is required',
      path: ['identifier'],
    },
  );

export const verifyPasswordResetOtpSchema = z
  .object({
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
    identifier: z.string().trim().optional(),
    email: z.string().trim().optional(),
    phone: z.string().trim().optional(),
  })
  .strict()
  .transform((data) => {
    const raw = (data.identifier || data.email || data.phone || '').trim();
    const isEmail = z.string().email().safeParse(raw.toLowerCase()).success;
    const normalizedLocalPhone = isEmail ? '' : normalizePhoneNumber(raw);
    const isPhone = !isEmail && BD_MOBILE_REGEX.test(normalizedLocalPhone);
    const normalizedPhone = isPhone ? `+88${normalizedLocalPhone}` : undefined;

    const result: {
      otp: string;
      identifier: string;
      channel: 'phone' | 'email';
      email?: string;
      phone?: string;
    } = {
      otp: data.otp,
      identifier: isPhone ? normalizedPhone! : raw.toLowerCase(),
      channel: isPhone ? 'phone' : 'email',
    };
    if (isPhone && normalizedPhone) {
      result.phone = normalizedPhone;
    } else {
      result.email = raw.toLowerCase();
    }
    return result;
  })
  .refine(
    (data) => {
      if (data.channel === 'phone') {
        return Boolean(data.phone && isValidBangladeshiPhone(data.phone));
      }
      return Boolean(data.email && z.string().email().safeParse(data.email).success);
    },
    {
      message: 'Valid email address or Bangladeshi mobile number (01XXXXXXXXX) is required',
      path: ['identifier'],
    },
  );

export const resetPasswordSchema = z
  .object({
    token: z.string().min(32, 'Invalid or malformed reset token').trim().optional(),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code')
      .optional(),
    identifier: z.string().trim().optional(),
    email: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    newPassword: z.string().min(10, 'New password must be at least 10 characters long'),
  })
  .strict()
  .transform((data) => {
    if (data.otp) {
      const raw = (data.identifier || data.email || data.phone || '').trim();
      const isEmail = z.string().email().safeParse(raw.toLowerCase()).success;
      const normalizedLocalPhone = isEmail ? '' : normalizePhoneNumber(raw);
      const isPhone = !isEmail && BD_MOBILE_REGEX.test(normalizedLocalPhone);
      const normalizedPhone = isPhone ? `+88${normalizedLocalPhone}` : undefined;

      const otpResult: {
        mode: 'otp';
        otp: string;
        identifier: string;
        channel: 'phone' | 'email';
        email?: string;
        phone?: string;
        newPassword: string;
      } = {
        mode: 'otp',
        otp: data.otp,
        identifier: isPhone ? normalizedPhone! : raw.toLowerCase(),
        channel: isPhone ? 'phone' : 'email',
        newPassword: data.newPassword,
      };
      if (isPhone && normalizedPhone) {
        otpResult.phone = normalizedPhone;
      } else {
        otpResult.email = raw.toLowerCase();
      }
      return otpResult;
    }

    return {
      mode: 'token' as const,
      token: data.token ?? '',
      newPassword: data.newPassword,
    };
  })
  .refine(
    (data) => {
      if (data.mode === 'otp') {
        if (data.channel === 'phone') {
          return Boolean(data.phone && isValidBangladeshiPhone(data.phone));
        }
        return Boolean(data.email && z.string().email().safeParse(data.email).success);
      }
      return Boolean(data.token && data.token.length >= 32);
    },
    {
      message: 'Either a valid 6-digit OTP with email/phone or a valid reset token is required',
      path: ['otp'],
    },
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(10, 'New password must be at least 10 characters long'),
  })
  .strict();

export const refreshTokenSchema = z.object({
  refreshToken: z.string().optional(),
});

export const confirmTwoFactorSchema = z
  .object({
    code: z
      .string()
      .length(6, 'TOTP code must be exactly 6 digits')
      .regex(/^\d{6}$/, 'Code must contain only digits'),
  })
  .strict();

export const verifyTwoFactorSchema = z.object({
  twoFactorToken: z.string().min(1, '2FA token is required'),
  code: z.string().min(6, 'Verification code or recovery code must be provided').trim(),
});

export const disableTwoFactorSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    code: z.string().min(6, 'Current TOTP code or recovery code is required').trim(),
  })
  .strict();

export const createCustomRoleSchema = z
  .object({
    name: z.string().trim().min(2, 'Role name must be at least 2 characters').max(80),
    description: z.string().trim().max(255).optional(),
    permissionCodes: z.array(z.string().trim().min(1).max(100)).max(200).default([]),
  })
  .strict();

export const adminSetTwoFactorSchema = z
  .object({
    enabled: z.boolean(),
  })
  .strict();

export const DEMO_LOGIN_ROLES = ['PRINCIPAL', 'TEACHER', 'ACCOUNTANT', 'GUARDIAN'] as const;

export const demoLoginSchema = z
  .object({
    role: z.enum(DEMO_LOGIN_ROLES),
  })
  .strict();

export type LoginDto = z.infer<typeof loginSchema>;
export type DemoLoginDto = z.infer<typeof demoLoginSchema>;
export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;
export type AcceptInvitationDto = z.infer<typeof acceptInvitationSchema>;
export type RequestPasswordResetDto = z.infer<typeof requestPasswordResetSchema>;
export type VerifyPasswordResetOtpDto = z.infer<typeof verifyPasswordResetOtpSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
export type ConfirmTwoFactorDto = z.infer<typeof confirmTwoFactorSchema>;
export type VerifyTwoFactorDto = z.infer<typeof verifyTwoFactorSchema>;
export type DisableTwoFactorDto = z.infer<typeof disableTwoFactorSchema>;
export type CreateCustomRoleDto = z.infer<typeof createCustomRoleSchema>;
export type AdminSetTwoFactorDto = z.infer<typeof adminSetTwoFactorSchema>;
