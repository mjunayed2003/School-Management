import { z } from 'zod';

export const uploadStaffDocumentSchema = z.object({
  documentType: z.enum([
    'APPOINTMENT_LETTER',
    'JOINING_REPORT',
    'NID_COPY',
    'BIRTH_CERTIFICATE',
    'EDUCATIONAL_CERTIFICATE',
    'EXPERIENCE_CERTIFICATE',
    'POLICE_VERIFICATION',
    'TIN_CERTIFICATE',
    'MEDICAL_REPORT',
    'CONTRACT_AGREEMENT',
    'OTHER',
  ]),
  title: z.string().min(1).max(150),
  fileName: z.string().min(1).max(255),
  fileContentBase64: z.string().min(1),
  accessReason: z.string().max(255).optional(),
});

export type UploadStaffDocumentDto = z.infer<typeof uploadStaffDocumentSchema>;

export const accessDocumentQuerySchema = z.object({
  accessReason: z.string().max(255).optional(),
  token: z.string().optional(),
});

export type AccessDocumentQueryDto = z.infer<typeof accessDocumentQuerySchema>;
