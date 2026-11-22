import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { ReportQueryDto } from '../dto/report-query.dto.js';
import type { DatasetQueryResult } from '../reporting.types.js';
import { ReportBuilderService } from './report-builder.service.js';

@Injectable()
export class StandardReportsService {
  constructor(
    @Inject(ReportBuilderService)
    private readonly reportBuilder: ReportBuilderService,
  ) {}

  /**
   * Standard Report 1: Student Enrollment Statistics
   */
  async getEnrollmentStatistics(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult> {
    const dto: ReportQueryDto = {
      datasetId: 'students_enrollment',
      selectedFields: ['studentCode', 'nameBn', 'nameEn', 'gender', 'rollNo', 'status'],
      filters: [],
      sorts: [{ field: 'studentCode', direction: 'asc' }],
      branchId,
      includeSensitive: false,
      page: 1,
      pageSize: 100,
    };
    return this.reportBuilder.executeQuery(tenantId, dto, principal);
  }

  /**
   * Standard Report 2: Attendance Summaries
   */
  async getAttendanceSummary(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult> {
    const dto: ReportQueryDto = {
      datasetId: 'attendance_summary',
      selectedFields: ['date', 'studentId', 'status', 'branchId'],
      filters: [],
      sorts: [{ field: 'date', direction: 'desc' }],
      branchId,
      includeSensitive: false,
      page: 1,
      pageSize: 100,
    };
    return this.reportBuilder.executeQuery(tenantId, dto, principal);
  }

  /**
   * Standard Report 3: Fee Collection & Dues Aging
   */
  async getFeeCollectionAging(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<DatasetQueryResult> {
    const dto: ReportQueryDto = {
      datasetId: 'fee_collection_aging',
      selectedFields: [
        'invoiceNumber',
        'studentId',
        'totalAmountPoisha',
        'paidAmountPoisha',
        'dueAmountPoisha',
        'agingBucket',
        'status',
      ],
      filters: [],
      sorts: [{ field: 'totalAmountPoisha', direction: 'desc' }],
      branchId,
      includeSensitive: false,
      page: 1,
      pageSize: 100,
    };
    return this.reportBuilder.executeQuery(tenantId, dto, principal);
  }

  /**
   * Standard Report 4: Results Analysis (Pass rates, grade distribution)
   */
  async getResultsAnalysis(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<DatasetQueryResult> {
    const dto: ReportQueryDto = {
      datasetId: 'exam_results_analysis',
      selectedFields: ['examId', 'studentId', 'obtainedMarks', 'gpa', 'letterGrade', 'isPass'],
      filters: [],
      sorts: [{ field: 'gpa', direction: 'desc' }],
      includeSensitive: false,
      page: 1,
      pageSize: 100,
    };
    return this.reportBuilder.executeQuery(tenantId, dto, principal);
  }

  /**
   * Standard Report 5: Teacher Workload
   */
  async getTeacherWorkload(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<DatasetQueryResult> {
    const dto: ReportQueryDto = {
      datasetId: 'teacher_workload',
      selectedFields: ['nameBn', 'nameEn', 'designation', 'status'],
      filters: [],
      sorts: [{ field: 'nameEn', direction: 'asc' }],
      includeSensitive: false,
      page: 1,
      pageSize: 100,
    };
    return this.reportBuilder.executeQuery(tenantId, dto, principal);
  }

  /**
   * Standard Report 6: Library & Transport Usage
   */
  async getLibraryAndTransportUsage(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ library: DatasetQueryResult; transport: DatasetQueryResult }> {
    const libDto: ReportQueryDto = {
      datasetId: 'library_usage',
      selectedFields: ['accessionNumber', 'borrowerId', 'isOverdue'],
      filters: [],
      sorts: [{ field: 'accessionNumber', direction: 'asc' }],
      includeSensitive: false,
      page: 1,
      pageSize: 50,
    };
    const transportDto: ReportQueryDto = {
      datasetId: 'transport_usage',
      selectedFields: ['routeName', 'vehicleNumber', 'capacity'],
      filters: [],
      sorts: [{ field: 'routeName', direction: 'asc' }],
      includeSensitive: false,
      page: 1,
      pageSize: 50,
    };

    const [library, transport] = await Promise.all([
      this.reportBuilder.executeQuery(tenantId, libDto, principal),
      this.reportBuilder.executeQuery(tenantId, transportDto, principal),
    ]);

    return { library, transport };
  }
}
