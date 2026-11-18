export interface TenantThemeColors {
  primary: string;
  primaryHover: string;
  secondary: string;
  accent: string;
  surface: string;
  background: string;
  text: string;
  textMuted: string;
  border: string;
}

export interface TenantBranding {
  tenantId?: string | undefined;
  name: string;
  shortName: string;
  nameBn?: string | undefined;
  nameEn?: string | undefined;
  institutionType?: string | undefined;
  subdomain?: string | undefined;
  logoUrl?: string | undefined;
  faviconUrl?: string | undefined;
  colors: TenantThemeColors;
}

export const DEFAULT_BRANDING: TenantBranding = {
  name: 'স্মার্ট ক্যাম্পাস',
  shortName: 'Smart Campus',
  logoUrl: '/images/default-logo.svg',
  colors: {
    primary: '#059669', // Emerald 600
    primaryHover: '#047857', // Emerald 700
    secondary: '#0284c7', // Sky 600
    accent: '#f59e0b', // Amber 500
    surface: '#ffffff',
    background: '#f8fafc',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#e2e8f0',
  },
};
