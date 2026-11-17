'use client';

import React from 'react';
import { useAuth } from '../../lib/auth/auth-context.js';

export interface CanProps {
  permission?: string;
  anyPermissions?: string[];
  allPermissions?: string[];
  role?: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Conditionally renders UI elements based on the authenticated user's permissions or role.
 *
 * NOTE: UI element hiding is strictly an ergonomic UX pattern to reduce cognitive overload.
 * It is NEVER the security boundary; every state-changing and data-reading action is
 * rigorously validated and authorized server-side by the backend.
 */
export function Can({
  permission,
  anyPermissions,
  allPermissions,
  role,
  fallback = null,
  children,
}: CanProps) {
  const { hasPermission, hasAnyPermission, hasAllPermissions, hasRole } = useAuth();

  let isAllowed = true;

  if (permission && !hasPermission(permission)) {
    isAllowed = false;
  }

  if (anyPermissions && anyPermissions.length > 0 && !hasAnyPermission(anyPermissions)) {
    isAllowed = false;
  }

  if (allPermissions && allPermissions.length > 0 && !hasAllPermissions(allPermissions)) {
    isAllowed = false;
  }

  if (role && !hasRole(role)) {
    isAllowed = false;
  }

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
