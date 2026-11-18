import { DEFAULT_BRANDING, type TenantBranding, type TenantThemeColors } from './branding.types';

// Strict 3 or 6 hex digits color pattern to prevent CSS injection
const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Validates whether a given string is a strict, safe hex color.
 */
export function isValidHexColor(color: unknown): color is string {
  if (typeof color !== 'string') return false;
  return HEX_COLOR_REGEX.test(color.trim());
}

/**
 * Sanitizes an incoming partial color object against safe defaults.
 */
export function sanitizeThemeColors(incoming?: Partial<TenantThemeColors>): TenantThemeColors {
  const defaults = DEFAULT_BRANDING.colors;
  if (!incoming) return { ...defaults };

  return {
    primary: isValidHexColor(incoming.primary) ? incoming.primary : defaults.primary,
    primaryHover: isValidHexColor(incoming.primaryHover)
      ? incoming.primaryHover
      : defaults.primaryHover,
    secondary: isValidHexColor(incoming.secondary) ? incoming.secondary : defaults.secondary,
    accent: isValidHexColor(incoming.accent) ? incoming.accent : defaults.accent,
    surface: isValidHexColor(incoming.surface) ? incoming.surface : defaults.surface,
    background: isValidHexColor(incoming.background) ? incoming.background : defaults.background,
    text: isValidHexColor(incoming.text) ? incoming.text : defaults.text,
    textMuted: isValidHexColor(incoming.textMuted) ? incoming.textMuted : defaults.textMuted,
    border: isValidHexColor(incoming.border) ? incoming.border : defaults.border,
  };
}

/**
 * Generates an inline CSS variable mapping object from verified colors.
 */
export function generateCssVariables(colors: TenantThemeColors): Record<string, string> {
  return {
    '--brand-primary': colors.primary,
    '--brand-primary-hover': colors.primaryHover,
    '--brand-secondary': colors.secondary,
    '--brand-accent': colors.accent,
    '--brand-surface': colors.surface,
    '--brand-background': colors.background,
    '--brand-text': colors.text,
    '--brand-text-muted': colors.textMuted,
    '--brand-border': colors.border,
  };
}

/**
 * Converts CSS variable mapping into a safe inline CSS style string for SSR embedding.
 */
export function generateCssVariableString(colors: TenantThemeColors): string {
  const vars = generateCssVariables(colors);
  return Object.entries(vars)
    .map(([key, val]) => `${key}: ${val};`)
    .join(' ');
}

/**
 * Resolves tenant branding based on hostname with safe fallbacks.
 */
export async function resolveTenantBranding(host?: string): Promise<TenantBranding> {
  if (!host) return DEFAULT_BRANDING;

  const hostWithoutPort = host.split(':')[0] ?? '';
  const parts = hostWithoutPort.split('.');
  const subdomain = parts.length > 2 && parts[0] ? parts[0].toLowerCase() : '';

  if (subdomain === 'darul-uloom') {
    return {
      tenantId: 't-1002',
      name: 'দারুল উলুম কামিল মাদ্রাসা',
      shortName: 'Darul Uloom',
      nameBn: 'দারুল উলুম কামিল মাদ্রাসা',
      nameEn: 'Darul Uloom Kamil Madrasa',
      institutionType: 'MADRASA',
      subdomain: 'darul-uloom',
      colors: sanitizeThemeColors({
        primary: '#047857',
        primaryHover: '#065f46',
        secondary: '#0f766e',
      }),
    };
  }

  if (subdomain === 'dhaka-poly') {
    return {
      tenantId: 't-1003',
      name: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
      shortName: 'Dhaka Poly',
      nameBn: 'সরকারি পলিটেকনিক ইনস্টিটিউট',
      nameEn: 'Government Polytechnic Institute',
      institutionType: 'POLYTECHNIC',
      subdomain: 'dhaka-poly',
      colors: sanitizeThemeColors({
        primary: '#b45309',
        primaryHover: '#92400e',
        secondary: '#0369a1',
      }),
    };
  }

  if (subdomain === 'dhaka-ideal' || subdomain === 'school') {
    return {
      tenantId: 't-1001',
      name: 'ঢাকা আইডিয়াল মডেল স্কুল',
      shortName: 'Dhaka Ideal',
      nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
      nameEn: 'Dhaka Ideal Model School',
      institutionType: 'SCHOOL',
      subdomain: 'dhaka-ideal',
      colors: sanitizeThemeColors({
        primary: '#4338ca',
        primaryHover: '#3730a3',
        secondary: '#0284c7',
      }),
    };
  }

  return {
    ...DEFAULT_BRANDING,
    colors: sanitizeThemeColors(DEFAULT_BRANDING.colors),
  };
}
