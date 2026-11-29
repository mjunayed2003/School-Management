import type { NavItem } from './types';

/**
 * Filters a navigation tree based on user permissions and role.
 *
 * NOTE: UI element hiding is strictly an ergonomic UX pattern to reduce cognitive overload.
 * It is NEVER the security boundary; every state-changing and data-reading action is
 * rigorously validated and authorized server-side by the backend.
 */
export function filterNavItems(
  items: NavItem[],
  userPermissions: string[] = [],
  userRole?: string,
): NavItem[] {
  const safePermissions = Array.isArray(userPermissions) ? userPermissions : [];
  const isSuperAdmin = userRole === 'SUPER_ADMIN' || safePermissions.includes('*');

  return items
    .filter((item) => {
      if (isSuperAdmin) return true;

      // Role check
      if (item.role && item.role !== userRole) {
        return false;
      }

      // Single permission check
      if (item.permission && !safePermissions.includes(item.permission)) {
        return false;
      }

      // Any permission check
      if (
        item.anyPermissions &&
        item.anyPermissions.length > 0 &&
        !item.anyPermissions.some((p) => safePermissions.includes(p))
      ) {
        return false;
      }

      return true;
    })
    .map((item) => {
      if (item.children && item.children.length > 0) {
        return {
          ...item,
          children: filterNavItems(item.children, safePermissions, userRole),
        };
      }
      return item;
    });
}
