import { Inject, Injectable } from '@nestjs/common';
import { ComplaintsService } from './services/complaints.service.js';
import type { PublicComplaintStatus } from './complaints.types.js';

export interface ComplaintsPublicService {
  getComplaintStatus(tenantId: string, trackingCode: string): Promise<PublicComplaintStatus>;
}

@Injectable()
export class ComplaintsPublicServiceImpl implements ComplaintsPublicService {
  constructor(
    @Inject(ComplaintsService)
    private readonly complaintsService: ComplaintsService,
  ) {}

  async getComplaintStatus(tenantId: string, trackingCode: string): Promise<PublicComplaintStatus> {
    return this.complaintsService.getPublicStatus(tenantId, trackingCode);
  }
}
