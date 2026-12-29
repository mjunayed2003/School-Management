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
  name: 'Smart Education',
  shortName: 'Smart Education',
  nameEn: 'Smart Education',
  nameBn: 'স্মার্ট এডুকেশন',
  logoUrl: '/images/default-logo.svg',
  faviconUrl: '/favicon.ico',
  colors: {
    primary: '#2E7D32', // PeopleDesk Green
    primaryHover: '#256628', // PeopleDesk Green Hover
    secondary: '#0284c7', // Sky 600
    accent: '#f59e0b', // Amber 500
    surface: '#ffffff',
    background: '#f8fafc',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#e2e8f0',
  },
};
