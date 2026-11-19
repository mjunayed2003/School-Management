import { Injectable, Inject } from '@nestjs/common';
import { AdmitCardService } from './services/admit-card.service.js';
import { FormFillupService } from './services/form-fillup.service.js';
import { SubjectCombinationsService } from './services/subject-combinations.service.js';
import type { AdmitCardVerificationResult } from './form-fillup.types.js';

export interface FormFillupPublicApi {
  verifyAdmitCard(tenantId: string, token: string): Promise<AdmitCardVerificationResult>;
  getStudentChoice(tenantId: string, studentId: string): Promise<unknown>;
}

@Injectable()
export class FormFillupPublicServiceImpl implements FormFillupPublicApi {
  constructor(
    @Inject(AdmitCardService)
    private readonly admitCardService: AdmitCardService,
    @Inject(FormFillupService)
    private readonly formFillupService: FormFillupService,
    @Inject(SubjectCombinationsService)
    private readonly combinationsService: SubjectCombinationsService,
  ) {}

  async verifyAdmitCard(tenantId: string, token: string): Promise<AdmitCardVerificationResult> {
    return this.admitCardService.verifyAdmitCardToken(tenantId, token);
  }

  async getStudentChoice(tenantId: string, studentId: string): Promise<unknown> {
    return this.combinationsService.getStudentChoice(tenantId, studentId);
  }
}
