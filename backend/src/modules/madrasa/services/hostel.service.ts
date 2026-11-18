import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import { FeeStructurePublicApi } from '../../fee-structure/fee-structure.public-api.js';
import { ArabicTextUtil } from '../utils/arabic-text.util.js';
import type {
  AllocateBedDto,
  ApproveOutpassDto,
  CheckoutVisitorLogDto,
  ConfirmOutpassGuardianDto,
  CreateHostelBedDto,
  CreateHostelBuildingDto,
  CreateHostelIncidentDto,
  CreateHostelMealPlanDto,
  CreateHostelRoomDto,
  CreateOutpassRequestDto,
  CreateVisitorLogDto,
  GateCheckOutpassDto,
  RecordMealAttendanceDto,
  RecordNightAttendanceDto,
  TransferBedDto,
  VacateBedDto,
} from '../dto/madrasa.dto.js';
import type {
  BedAllocationDetail,
  HostelBuildingDetail,
  HostelRoomDetail,
  OutpassDetail,
  OutpassStatus,
  RoomType,
  VisitorLogEntry,
} from '../madrasa.types.js';

@Injectable()
export class HostelService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
    @Inject(FeeStructurePublicApi)
    private readonly feeStructureApi: FeeStructurePublicApi,
  ) {}

  // =========================================================================
  // 1. Buildings, Rooms & Beds Management
  // =========================================================================

  async createBuilding(
    tenantId: string,
    dto: CreateHostelBuildingDto,
    principal: AuthenticatedPrincipal,
  ): Promise<HostelBuildingDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const building = await tx.hostelBuilding.create({
        data: {
          tenantId,
          nameBn: dto.nameBn.trim(),
          nameAr: dto.nameAr ? ArabicTextUtil.normalizePreservingDiacritics(dto.nameAr) : null,
          nameEn: dto.nameEn.trim(),
          code: dto.code.trim().toUpperCase(),
          gender: dto.gender || 'MALE',
          capacity: dto.capacity ?? 0,
          wardenId: dto.wardenId ?? null,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelBuilding',
        entityId: building.id,
        action: 'CREATE',
        newValues: { code: building.code, nameBn: building.nameBn },
      });

      return {
        id: building.id,
        tenantId: building.tenantId,
        nameBn: building.nameBn,
        nameAr: building.nameAr,
        nameEn: building.nameEn,
        code: building.code,
        gender: building.gender,
        capacity: building.capacity,
        wardenId: building.wardenId,
        isActive: building.isActive,
      };
    });
  }

  async listBuildings(tenantId: string): Promise<HostelBuildingDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const buildings = await tx.hostelBuilding.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });

      const results: HostelBuildingDetail[] = [];
      for (const b of buildings) {
        const totalRooms = await tx.hostelRoom.count({
          where: { tenantId, buildingId: b.id, isActive: true },
        });

        results.push({
          id: b.id,
          tenantId: b.tenantId,
          nameBn: b.nameBn,
          nameAr: b.nameAr,
          nameEn: b.nameEn,
          code: b.code,
          gender: b.gender,
          capacity: b.capacity,
          totalRooms,
          wardenId: b.wardenId,
          isActive: b.isActive,
        });
      }

      return results;
    });
  }

  async createRoom(
    tenantId: string,
    dto: CreateHostelRoomDto,
    principal: AuthenticatedPrincipal,
  ): Promise<HostelRoomDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const room = await tx.hostelRoom.create({
        data: {
          tenantId,
          buildingId: dto.buildingId,
          roomNumber: dto.roomNumber.trim(),
          floor: dto.floor ?? 1,
          capacity: dto.capacity ?? 4,
          roomType: dto.roomType || 'DORMITORY',
          monthlyFeeMinor: dto.monthlyFeeMinor ?? 0,
          feePlanId: dto.feePlanId ?? null,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelRoom',
        entityId: room.id,
        action: 'CREATE',
        newValues: { roomNumber: room.roomNumber, buildingId: room.buildingId },
      });

      return {
        id: room.id,
        tenantId: room.tenantId,
        buildingId: room.buildingId,
        roomNumber: room.roomNumber,
        floor: room.floor,
        capacity: room.capacity,
        roomType: room.roomType as RoomType,
        monthlyFeeMinor: room.monthlyFeeMinor,
        feePlanId: room.feePlanId,
        beds: [],
        isActive: room.isActive,
      };
    });
  }

  async createBed(tenantId: string, dto: CreateHostelBedDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const bed = await tx.hostelBed.create({
        data: {
          tenantId,
          roomId: dto.roomId,
          bedNumber: dto.bedNumber.trim(),
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelBed',
        entityId: bed.id,
        action: 'CREATE',
        newValues: { roomId: bed.roomId, bedNumber: bed.bedNumber },
      });

      return bed;
    });
  }

  // =========================================================================
  // 2. Bed Allocation & Movement History (Double-Allocation Protection)
  // =========================================================================

  /**
   * Allocates a bed to a student.
   * Defends against double-allocation at application and database constraint level.
   */
  async allocateBed(
    tenantId: string,
    dto: AllocateBedDto,
    principal: AuthenticatedPrincipal,
  ): Promise<BedAllocationDetail> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // IDOR Check: Guardians may only create outpass requests for their linked child
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linked.includes(dto.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only create outpass requests for your linked child',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify Bed exists & acquire exclusive row lock (FOR UPDATE semantics) to prevent double allocation race conditions
      let bed;
      try {
        bed = await tx.hostelBed.update({
          where: { tenantId_id: { tenantId, id: dto.bedId } },
          data: { updatedAt: new Date() },
        });
      } catch {
        throw new NotFoundException('Hostel bed not found or inactive');
      }
      if (!bed.isActive) {
        throw new NotFoundException('Hostel bed not found or inactive');
      }

      // 2. Double-Allocation Prevention Check
      const activeBedOccupant = await tx.hostelBedAllocation.findFirst({
        where: {
          tenantId,
          bedId: dto.bedId,
          status: 'ACTIVE',
          vacatedAt: null,
        },
      });

      if (activeBedOccupant) {
        throw new BadRequestException(
          'Double allocation rejected: This bed is already occupied by an active student allocation',
        );
      }

      // 3. Ensure student does not already have an active bed
      const activeStudentBed = await tx.hostelBedAllocation.findFirst({
        where: {
          tenantId,
          studentId: dto.studentId,
          status: 'ACTIVE',
          vacatedAt: null,
        },
      });

      if (activeStudentBed) {
        throw new BadRequestException(
          'Student already has an active bed allocation. Use transfer or vacate first.',
        );
      }

      // 4. Create allocation
      const allocation = await tx.hostelBedAllocation.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          bedId: dto.bedId,
          allocatedAt: new Date(),
          status: 'ACTIVE',
          remarks: dto.remarks ? ArabicTextUtil.normalizePreservingDiacritics(dto.remarks) : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelBedAllocation',
        entityId: allocation.id,
        action: 'CREATE',
        newValues: { studentId: allocation.studentId, bedId: allocation.bedId },
      });

      return {
        id: allocation.id,
        tenantId: allocation.tenantId,
        studentId: allocation.studentId,
        studentName: student.nameBn || student.nameEn,
        bedId: allocation.bedId,
        bedNumber: bed.bedNumber,
        allocatedAt: allocation.allocatedAt.toISOString(),
        vacatedAt: null,
        status: 'ACTIVE',
        remarks: allocation.remarks,
      };
    });
  }

  /**
   * Transfers a student to a different bed with movement history logging.
   */
  async transferBed(
    tenantId: string,
    dto: TransferBedDto,
    principal: AuthenticatedPrincipal,
  ): Promise<BedAllocationDetail> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // IDOR Check: Guardians may only create outpass requests for their linked child
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linked.includes(dto.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only create outpass requests for your linked child',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Find student's current active allocation
      const currentAlloc = await tx.hostelBedAllocation.findFirst({
        where: {
          tenantId,
          studentId: dto.studentId,
          status: 'ACTIVE',
          vacatedAt: null,
        },
      });

      if (!currentAlloc) {
        throw new NotFoundException('Active bed allocation not found for this student');
      }

      // 2. Verify target bed is vacant & acquire exclusive row lock to prevent concurrent transfer races
      let targetBed;
      try {
        targetBed = await tx.hostelBed.update({
          where: { tenantId_id: { tenantId, id: dto.toBedId } },
          data: { updatedAt: new Date() },
        });
      } catch {
        throw new NotFoundException('Target bed not found or inactive');
      }
      if (!targetBed.isActive) {
        throw new NotFoundException('Target bed not found or inactive');
      }

      const targetOccupant = await tx.hostelBedAllocation.findFirst({
        where: {
          tenantId,
          bedId: dto.toBedId,
          status: 'ACTIVE',
          vacatedAt: null,
        },
      });

      if (targetOccupant) {
        throw new BadRequestException('Target bed is already occupied');
      }

      const now = new Date();

      // 3. Mark old allocation as TRANSFERRED
      await tx.hostelBedAllocation.update({
        where: { tenantId_id: { tenantId, id: currentAlloc.id } },
        data: { status: 'TRANSFERRED', vacatedAt: now },
      });

      // 4. Create new allocation
      const newAlloc = await tx.hostelBedAllocation.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          bedId: dto.toBedId,
          allocatedAt: now,
          status: 'ACTIVE',
          remarks: `Transferred from bed ${currentAlloc.bedId}. Reason: ${dto.reason}`,
        },
      });

      // 5. Record movement history
      await tx.hostelAllocationHistory.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          fromBedId: currentAlloc.bedId,
          toBedId: dto.toBedId,
          transferDate: now,
          reason: dto.reason,
          transferApprovedById: principal.userId ?? 'system',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelBedAllocation',
        entityId: newAlloc.id,
        action: 'UPDATE',
        newValues: {
          studentId: dto.studentId,
          fromBedId: currentAlloc.bedId,
          toBedId: dto.toBedId,
          reason: dto.reason,
        },
      });

      return {
        id: newAlloc.id,
        tenantId: newAlloc.tenantId,
        studentId: newAlloc.studentId,
        studentName: student.nameBn || student.nameEn,
        bedId: newAlloc.bedId,
        allocatedAt: newAlloc.allocatedAt.toISOString(),
        vacatedAt: null,
        status: 'ACTIVE',
        remarks: newAlloc.remarks,
      };
    });
  }

  /**
   * Vacates a bed allocation.
   */
  async vacateBed(tenantId: string, dto: VacateBedDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const alloc = await tx.hostelBedAllocation.findUnique({
        where: { tenantId_id: { tenantId, id: dto.allocationId } },
      });

      if (!alloc || alloc.status !== 'ACTIVE') {
        throw new NotFoundException('Active allocation not found');
      }

      const vacated = await tx.hostelBedAllocation.update({
        where: { tenantId_id: { tenantId, id: dto.allocationId } },
        data: {
          status: 'VACATED',
          vacatedAt: new Date(),
          remarks: dto.reason ? `Vacated: ${dto.reason}` : alloc.remarks,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelBedAllocation',
        entityId: vacated.id,
        action: 'UPDATE',
        newValues: { status: 'VACATED', vacatedAt: vacated.vacatedAt },
      });

      return vacated;
    });
  }

  // =========================================================================
  // 3. Meal Plans & Daily Meal Attendance
  // =========================================================================

  async createMealPlan(
    tenantId: string,
    dto: CreateHostelMealPlanDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.hostelMealPlan.create({
        data: {
          tenantId,
          nameBn: dto.nameBn.trim(),
          nameEn: dto.nameEn.trim(),
          code: dto.code.trim().toUpperCase(),
          monthlyFeeMinor: dto.monthlyFeeMinor ?? 0,
          isRamadanSpecial: dto.isRamadanSpecial ?? false,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelMealPlan',
        entityId: plan.id,
        action: 'CREATE',
        newValues: { code: plan.code, monthlyFeeMinor: plan.monthlyFeeMinor },
      });

      return plan;
    });
  }

  async recordMealAttendance(
    tenantId: string,
    dto: RecordMealAttendanceDto,
    principal: AuthenticatedPrincipal,
  ) {
    const mealDate = new Date(`${dto.mealDate}T00:00:00.000Z`);

    return this.tenantDb.run(tenantId, async (tx) => {
      const attendance = await tx.hostelMealAttendance.upsert({
        where: {
          tenantId_studentId_mealDate_mealType: {
            tenantId,
            studentId: dto.studentId,
            mealDate,
            mealType: dto.mealType,
          },
        },
        create: {
          tenantId,
          studentId: dto.studentId,
          mealDate,
          mealType: dto.mealType,
          status: dto.status || 'PRESENT',
          recordedById: principal.userId ?? 'system',
          remarks: dto.remarks ?? null,
        },
        update: {
          status: dto.status || 'PRESENT',
          recordedById: principal.userId ?? 'system',
          remarks: dto.remarks ?? null,
        },
      });

      return attendance;
    });
  }

  // =========================================================================
  // 4. Guardian Visitor Log (Append-Only)
  // =========================================================================

  /**
   * Logs a guardian or relative visitor entry.
   * Sensitive phone is encrypted.
   */
  async createVisitorLog(
    tenantId: string,
    dto: CreateVisitorLogDto,
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogEntry> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // IDOR Check: Guardians may only create outpass requests for their linked child
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linked.includes(dto.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only create outpass requests for your linked child',
        );
      }
    }

    const phoneEncrypted = dto.visitorPhone
      ? this.fieldEncryption.encryptField(dto.visitorPhone)
      : null;
    const phoneBlindIndex = dto.visitorPhone
      ? this.fieldEncryption.blindIndex(dto.visitorPhone, 'phone')
      : null;

    return this.tenantDb.run(tenantId, async (tx) => {
      const log = await tx.hostelVisitorLog.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          visitorName: dto.visitorName.trim(),
          relationship: dto.relationship.trim(),
          visitorPhoneEncrypted: phoneEncrypted,
          visitorPhoneBlindIndex: phoneBlindIndex,
          nidOrIdMasked: dto.nidOrIdMasked ?? null,
          timeIn: new Date(),
          approvedById: principal.userId ?? 'system',
          notes: dto.notes ? ArabicTextUtil.normalizePreservingDiacritics(dto.notes) : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelVisitorLog',
        entityId: log.id,
        action: 'CREATE',
        newValues: {
          studentId: log.studentId,
          visitorName: log.visitorName,
          relationship: log.relationship,
        },
      });

      return {
        id: log.id,
        tenantId: log.tenantId,
        studentId: log.studentId,
        studentName: student.nameBn || student.nameEn,
        visitorName: log.visitorName,
        relationship: log.relationship,
        nidOrIdMasked: log.nidOrIdMasked,
        timeIn: log.timeIn.toISOString(),
        timeOut: null,
        approvedById: log.approvedById,
        notes: log.notes,
      };
    });
  }

  /**
   * Marks visitor exit time.
   * Strictly append-only: updates to visitor details or deletions are rejected.
   */
  async checkoutVisitorLog(
    tenantId: string,
    logId: string,
    dto: CheckoutVisitorLogDto,
    _principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const log = await tx.hostelVisitorLog.findUnique({
        where: { tenantId_id: { tenantId, id: logId } },
      });

      if (!log) {
        throw new NotFoundException('Visitor log entry not found');
      }

      if (log.timeOut) {
        throw new BadRequestException('Visitor has already been checked out');
      }

      const updated = await tx.hostelVisitorLog.update({
        where: { tenantId_id: { tenantId, id: logId } },
        data: {
          timeOut: new Date(),
          notes: dto.notes ? `${log.notes || ''} | Checkout: ${dto.notes}` : log.notes,
        },
      });

      return updated;
    });
  }

  async listVisitorLogs(
    tenantId: string,
    params: { studentId?: string | undefined },
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogEntry[]> {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (params.studentId && !linked.includes(params.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only view records for your linked child',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: { tenantId: string; studentId?: string } = { tenantId };
      if (params.studentId) where.studentId = params.studentId;

      const logs = await tx.hostelVisitorLog.findMany({
        where,
        orderBy: { timeIn: 'desc' },
        take: 50,
      });

      return logs.map(
        (l: {
          id: string;
          tenantId: string;
          studentId: string;
          visitorName: string;
          relationship: string;
          nidOrIdMasked: string | null;
          timeIn: Date;
          timeOut: Date | null;
          approvedById: string;
          notes: string | null;
        }) => ({
          id: l.id,
          tenantId: l.tenantId,
          studentId: l.studentId,
          visitorName: l.visitorName,
          relationship: l.relationship,
          nidOrIdMasked: l.nidOrIdMasked,
          timeIn: l.timeIn.toISOString(),
          timeOut: l.timeOut ? l.timeOut.toISOString() : null,
          approvedById: l.approvedById,
          notes: l.notes,
        }),
      );
    });
  }

  // =========================================================================
  // 5. Outpass & Leave Workflow (Guardian Confirmation Required)
  // =========================================================================

  /**
   * Creates an outpass/leave request.
   */
  async createOutpassRequest(
    tenantId: string,
    dto: CreateOutpassRequestDto,
    principal: AuthenticatedPrincipal,
  ): Promise<OutpassDetail> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // IDOR Check: Guardians may only create outpass requests for their linked child
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linked.includes(dto.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only create outpass requests for your linked child',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const outpass = await tx.hostelOutpassRequest.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          reason: ArabicTextUtil.normalizePreservingDiacritics(dto.reason),
          destination: dto.destination.trim(),
          outTimeExpected: new Date(dto.outTimeExpected),
          returnTimeExpected: new Date(dto.returnTimeExpected),
          status: 'REQUESTED',
          guardianConfirmed: false,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelOutpassRequest',
        entityId: outpass.id,
        action: 'CREATE',
        newValues: { studentId: outpass.studentId, destination: outpass.destination },
      });

      return {
        id: outpass.id,
        tenantId: outpass.tenantId,
        studentId: outpass.studentId,
        studentName: student.nameBn || student.nameEn,
        reason: outpass.reason,
        destination: outpass.destination,
        outTimeExpected: outpass.outTimeExpected.toISOString(),
        returnTimeExpected: outpass.returnTimeExpected.toISOString(),
        status: outpass.status as OutpassStatus,
        guardianConfirmed: outpass.guardianConfirmed,
        createdAt: outpass.createdAt.toISOString(),
      };
    });
  }

  /**
   * Guardian confirms the outpass request.
   */
  async confirmOutpassByGuardian(
    tenantId: string,
    dto: ConfirmOutpassGuardianDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const outpass = await tx.hostelOutpassRequest.findUnique({
        where: { tenantId_id: { tenantId, id: dto.outpassId } },
      });

      if (!outpass) {
        throw new NotFoundException('Outpass request not found');
      }

      // Strict Guardian Verification: Only linked guardians may confirm an outpass request
      const role = (principal.role ?? '').toUpperCase();
      if (role !== 'GUARDIAN' && role !== 'SUPER_ADMIN') {
        throw new ForbiddenException(
          'Access denied: Only a registered guardian may confirm a student outpass request',
        );
      }

      if (role === 'GUARDIAN') {
        const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
        if (!linked.includes(outpass.studentId)) {
          throw new ForbiddenException(
            'Access denied: You may only confirm outpass for your child',
          );
        }
      }

      const updated = await tx.hostelOutpassRequest.update({
        where: { tenantId_id: { tenantId, id: dto.outpassId } },
        data: {
          guardianConfirmed: true,
          guardianConfirmedAt: new Date(),
          guardianConfirmedById: principal.userId ?? 'guardian',
          status: 'GUARDIAN_CONFIRMED',
          notes: dto.guardianNotes
            ? `${outpass.notes || ''} | Guardian note: ${dto.guardianNotes}`
            : outpass.notes,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelOutpassRequest',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: { status: 'GUARDIAN_CONFIRMED', guardianConfirmed: true },
      });

      return updated;
    });
  }

  /**
   * Staff/Warden approves the outpass.
   * SECURITY RULE: Explicit guardian confirmation is strictly required prior to staff approval!
   */
  async approveOutpass(
    tenantId: string,
    dto: ApproveOutpassDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const outpass = await tx.hostelOutpassRequest.findUnique({
        where: { tenantId_id: { tenantId, id: dto.outpassId } },
      });

      if (!outpass) {
        throw new NotFoundException('Outpass request not found');
      }

      // CRITICAL SAFEGUARD: Guardian confirmation check
      if (dto.approved && !outpass.guardianConfirmed) {
        throw new BadRequestException(
          'Security refusal: Outpass request requires explicit guardian confirmation prior to warden/staff approval',
        );
      }

      const nextStatus = dto.approved ? 'APPROVED' : 'REJECTED';

      const updated = await tx.hostelOutpassRequest.update({
        where: { tenantId_id: { tenantId, id: dto.outpassId } },
        data: {
          status: nextStatus,
          approvedById: principal.userId ?? 'warden',
          notes: dto.staffNotes
            ? `${outpass.notes || ''} | Warden note: ${dto.staffNotes}`
            : outpass.notes,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelOutpassRequest',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: { status: nextStatus, approvedById: principal.userId },
      });

      return updated;
    });
  }

  /**
   * Gatekeeper records physical check-out or return.
   */
  async gateCheckOutpass(
    tenantId: string,
    dto: GateCheckOutpassDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const outpass = await tx.hostelOutpassRequest.findUnique({
        where: { tenantId_id: { tenantId, id: dto.outpassId } },
      });

      if (!outpass) {
        throw new NotFoundException('Outpass request not found');
      }

      if (dto.action === 'CHECK_OUT') {
        if (outpass.status !== 'APPROVED') {
          throw new BadRequestException('Child cannot exit gate without an APPROVED outpass');
        }

        return tx.hostelOutpassRequest.update({
          where: { tenantId_id: { tenantId, id: dto.outpassId } },
          data: {
            status: 'CHECKED_OUT',
            actualOutTime: new Date(),
            gateCheckedOutById: principal.userId ?? 'gatekeeper',
          },
        });
      }

      // CHECK_IN (Return)
      if (outpass.status !== 'CHECKED_OUT') {
        throw new BadRequestException('Student was not recorded as checked out');
      }

      return tx.hostelOutpassRequest.update({
        where: { tenantId_id: { tenantId, id: dto.outpassId } },
        data: {
          status: 'RETURNED',
          actualReturnTime: new Date(),
          gateCheckedInById: principal.userId ?? 'gatekeeper',
        },
      });
    });
  }

  // =========================================================================
  // 6. Night Curfew & Bed Attendance
  // =========================================================================

  async recordNightAttendance(
    tenantId: string,
    dto: RecordNightAttendanceDto,
    principal: AuthenticatedPrincipal,
  ) {
    const attendanceDate = new Date(`${dto.attendanceDate}T00:00:00.000Z`);

    return this.tenantDb.run(tenantId, async (tx) => {
      const record = await tx.hostelNightAttendance.upsert({
        where: {
          tenantId_studentId_attendanceDate: {
            tenantId,
            studentId: dto.studentId,
            attendanceDate,
          },
        },
        create: {
          tenantId,
          studentId: dto.studentId,
          attendanceDate,
          status: dto.status,
          verifiedById: principal.userId ?? 'system',
          remarks: dto.remarks ? ArabicTextUtil.normalizePreservingDiacritics(dto.remarks) : null,
        },
        update: {
          status: dto.status,
          verifiedById: principal.userId ?? 'system',
          remarks: dto.remarks ? ArabicTextUtil.normalizePreservingDiacritics(dto.remarks) : null,
        },
      });

      return record;
    });
  }

  // =========================================================================
  // 7. Hostel Incidents (Reference Link to Discipline Records)
  // =========================================================================

  async createHostelIncident(
    tenantId: string,
    dto: CreateHostelIncidentDto,
    principal: AuthenticatedPrincipal,
  ) {
    const incidentDate = new Date(`${dto.incidentDate}T00:00:00.000Z`);

    return this.tenantDb.run(tenantId, async (tx) => {
      const incident = await tx.hostelIncident.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          incidentDate,
          severity: dto.severity || 'MINOR',
          title: dto.title.trim(),
          description: ArabicTextUtil.normalizePreservingDiacritics(dto.description),
          actionTaken: dto.actionTaken
            ? ArabicTextUtil.normalizePreservingDiacritics(dto.actionTaken)
            : null,
          reportedById: principal.userId ?? 'warden',
          disciplineIncidentId: dto.disciplineIncidentId ?? null, // Reference link only
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HostelIncident',
        entityId: incident.id,
        action: 'CREATE',
        newValues: {
          studentId: incident.studentId,
          severity: incident.severity,
          title: incident.title,
        },
      });

      return incident;
    });
  }
}
