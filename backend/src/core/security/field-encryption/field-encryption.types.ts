export type FieldType = 'phone' | 'nid' | 'birth_reg_no' | 'email' | 'generic';

export interface CiphertextBundle {
  version: string;
  ivHex: string;
  tagHex: string;
  ciphertextHex: string;
  rawBundle: string;
}

export interface KeyRotationResult {
  changed: boolean;
  version: string;
  ciphertext: string;
}

export interface PiiRevealRequest {
  tenantId: string;
  actorId: string;
  actorRoles?: string[];
  actorPermissions?: string[];
  resourceType: string;
  resourceId: string;
  fieldName: string;
  ciphertext: string;
  fieldType?: FieldType;
  reason?: string | null | undefined;
  ipAddress?: string | null | undefined;
  userAgent?: string | null | undefined;
}
