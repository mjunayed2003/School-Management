export interface CurrentUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: string;
  tenantId?: string;
  permissions: string[];
}

export interface NavItem {
  id: string;
  titleKey: string;
  href: string;
  icon?: string;
  permission?: string;
  anyPermissions?: string[];
  role?: string;
  badge?: string;
  children?: NavItem[];
}
