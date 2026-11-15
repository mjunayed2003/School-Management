import { z } from 'zod';
import { safeUnicodeString } from '../../../core/validation/unicode-sanitizer.js';
import { hasAcceptableContrast, isValidHexColor } from '../utils/color-contrast.js';

export const HexColorSchema = z
  .string()
  .refine(isValidHexColor, { message: 'Must be a valid hex color (e.g. #1E40AF)' })
  .refine((val) => hasAcceptableContrast(val), {
    message: 'Color fails WCAG AA minimum contrast ratio (at least 3.0:1 against white or black)',
  });

export const UpdateBrandingSchema = z
  .object({
    institutionNameBn: safeUnicodeString(1, 200),
    institutionNameEn: safeUnicodeString(1, 200),
    institutionNameAr: safeUnicodeString(1, 200).optional().nullable(),
    primaryColor: HexColorSchema.default('#1E40AF'),
    secondaryColor: HexColorSchema.default('#F3F4F6'),
    address: safeUnicodeString(1, 255).optional().nullable(),
    phone: safeUnicodeString(1, 50).optional().nullable(),
    email: z.string().email().max(100).optional().nullable(),
    website: safeUnicodeString(1, 100).optional().nullable(),
    eiin: safeUnicodeString(1, 50).optional().nullable(),
    registrationNumber: safeUnicodeString(1, 100).optional().nullable(),
    headerText: safeUnicodeString(1, 255).optional().nullable(),
    footerText: safeUnicodeString(1, 255).optional().nullable(),
  })
  .strict();

export type UpdateBrandingDto = z.infer<typeof UpdateBrandingSchema>;
