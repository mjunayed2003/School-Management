export interface CurrentUser {
  id: string;
  name: string;
  fullName?: string;
  email?: string;
  phone?: string;
  role: string;
  tenantId?: string;
  institutionType?: string;
  enabledFeatures?: string[];
  tenantStatus?: 'ACTIVE' | 'SUSPENDED' | 'TRIAL' | 'PAST_DUE' | 'PENDING';
  subscriptionStatus?: 'active' | 'suspended' | 'past_due' | 'trial' | 'cancelled';
  permissions: string[];
  activeBranchId?: string;
  allowedBranchIds?: string[];
  isOrgWide?: boolean;
  branches?: Array<{
    id: string;
    nameEn: string;
    nameBn: string;
    code: string;
    isDefault: boolean;
  }>;
}

export interface NavItem {
  id: string;
  titleKey: string;
  titleEn?: string;
  href: string;
  icon?: string;
  permission?: string;
  anyPermissions?: string[];
  role?: string;
  institutionTypes?: string[];
  requiredFeature?: string;
  badge?: string;
  children?: NavItem[];
}
