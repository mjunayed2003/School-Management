export const BRANCH_PERMISSIONS = {
  BRANCH_MANAGE: 'branch.manage',
  BRANCH_SWITCH: 'branch.switch',
  ORG_DASHBOARD_READ: 'org.dashboard.read',
} as const;

export type BranchPermission =
  (typeof BRANCH_PERMISSIONS)[keyof typeof BRANCH_PERMISSIONS];
