import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, TransportStaff, TransportVehicleStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateRouteDto,
  UpdateRouteDto,
  CreateStopDto,
  UpdateStopDto,
} from '../dto/route.dto.js';
import type { CreateVehicleDto, UpdateVehicleDto } from '../dto/vehicle.dto.js';
import type { CreateTransportStaffDto, UpdateTransportStaffDto } from '../dto/staff.dto.js';
import type { AssignStudentTransportDto } from '../dto/assignment.dto.js';
import type { UpdateTransportConfigDto } from '../dto/config.dto.js';
import type {
  DecryptedTransportStaff,
  TransportStaffType,
  VehicleDocumentAlert,
} from '../transport.types.js';

@Injectable()
export class TransportFleetService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  // ==========================================================================
  // Routes & Stops
  // ==========================================================================

  async createRoute(tenantId: string, dto: CreateRouteDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.transportRoute.findUnique({
        where: { tenantId_code: { tenantId, code: dto.code } },
      });
      if (existing) {
        throw new BadRequestException(`Route code "${dto.code}" already exists.`);
      }

      const route = await tx.transportRoute.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn,
          description: dto.description,
          startLocation: dto.startLocation,
          endLocation: dto.endLocation,
          monthlyFeeMinorUnits: dto.monthlyFeeMinorUnits ? BigInt(dto.monthlyFeeMinorUnits) : 0n,
          feePlanId: dto.feePlanId,
          isActive: dto.isActive ?? true,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.route.created',
        entityType: 'TransportRoute',
        entityId: route.id,
        details: { code: route.code, name: route.name },
      });

      return route;
    });
  }

  async updateRoute(
    tenantId: string,
    id: string,
    dto: UpdateRouteDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const route = await tx.transportRoute.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!route) {
        throw new NotFoundException('Transport route not found');
      }

      const updated = await tx.transportRoute.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.startLocation ? { startLocation: dto.startLocation } : {}),
          ...(dto.endLocation ? { endLocation: dto.endLocation } : {}),
          ...(dto.monthlyFeeMinorUnits !== undefined
            ? { monthlyFeeMinorUnits: BigInt(dto.monthlyFeeMinorUnits) }
            : {}),
          ...(dto.feePlanId !== undefined ? { feePlanId: dto.feePlanId } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.route.updated',
        entityType: 'TransportRoute',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async listRoutes(
    tenantId: string,
    query?: { q?: string | undefined; page?: number | undefined; limit?: number | undefined },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.TransportRouteWhereInput = { tenantId };
      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { startLocation: { contains: search, mode: 'insensitive' } },
          { endLocation: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.transportRoute.findMany({
          where,
          include: {
            stops: { orderBy: { sequence: 'asc' } },
            _count: { select: { studentAssignments: true, assignedVehicles: true } },
          },
          orderBy: { code: 'asc' },
          skip,
          take: limit,
        }),
        tx.transportRoute.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  async getRoute(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const route = await tx.transportRoute.findUnique({
        where: { tenantId_id: { tenantId, id } },
        include: {
          stops: { orderBy: { sequence: 'asc' } },
          assignedVehicles: true,
          _count: { select: { studentAssignments: true } },
        },
      });
      if (!route) {
        throw new NotFoundException('Route not found');
      }
      return route;
    });
  }

  async createStop(
    tenantId: string,
    routeId: string,
    dto: CreateStopDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const route = await tx.transportRoute.findUnique({
        where: { tenantId_id: { tenantId, id: routeId } },
      });
      if (!route) {
        throw new NotFoundException('Route not found');
      }

      const stop = await tx.transportStop.create({
        data: {
          tenantId,
          routeId,
          name: dto.name,
          nameBn: dto.nameBn,
          sequence: dto.sequence,
          latitude: dto.latitude,
          longitude: dto.longitude,
          pickupTime: dto.pickupTime,
          dropTime: dto.dropTime,
          geofenceRadiusMeters: dto.geofenceRadiusMeters ?? 100,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.stop.created',
        entityType: 'TransportStop',
        entityId: stop.id,
        details: { routeId, name: stop.name, sequence: stop.sequence },
      });

      return stop;
    });
  }

  async updateStop(
    tenantId: string,
    id: string,
    dto: UpdateStopDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const stop = await tx.transportStop.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!stop) {
        throw new NotFoundException('Transport stop not found');
      }

      const updated = await tx.transportStop.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.sequence !== undefined ? { sequence: dto.sequence } : {}),
          ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
          ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
          ...(dto.pickupTime !== undefined ? { pickupTime: dto.pickupTime } : {}),
          ...(dto.dropTime !== undefined ? { dropTime: dto.dropTime } : {}),
          ...(dto.geofenceRadiusMeters !== undefined
            ? { geofenceRadiusMeters: dto.geofenceRadiusMeters }
            : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.stop.updated',
        entityType: 'TransportStop',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async deleteStop(tenantId: string, id: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const stop = await tx.transportStop.findUnique({
        where: { tenantId_id: { tenantId, id } },
        include: {
          _count: { select: { pickupAssignments: true, dropAssignments: true } },
        },
      });
      if (!stop) {
        throw new NotFoundException('Transport stop not found');
      }

      if (stop._count.pickupAssignments > 0 || stop._count.dropAssignments > 0) {
        throw new BadRequestException(
          'Cannot delete stop: Students are currently assigned to this stop.',
        );
      }

      await tx.transportStop.delete({
        where: { tenantId_id: { tenantId, id } },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.stop.deleted',
        entityType: 'TransportStop',
        entityId: id,
        details: { name: stop.name },
      });

      return { success: true };
    });
  }

  // ==========================================================================
  // Vehicles & Maintenance / Document Expiry Alerts
  // ==========================================================================

  async createVehicle(tenantId: string, dto: CreateVehicleDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.transportVehicle.findUnique({
        where: {
          tenantId_registrationNumber: {
            tenantId,
            registrationNumber: dto.registrationNumber,
          },
        },
      });
      if (existing) {
        throw new BadRequestException(
          `Vehicle registration "${dto.registrationNumber}" already registered.`,
        );
      }

      const vehicle = await tx.transportVehicle.create({
        data: {
          tenantId,
          registrationNumber: dto.registrationNumber,
          vehicleType: dto.vehicleType,
          capacity: dto.capacity,
          fitnessExpiryDate: new Date(dto.fitnessExpiryDate),
          insuranceExpiryDate: new Date(dto.insuranceExpiryDate),
          taxTokenExpiryDate: dto.taxTokenExpiryDate ? new Date(dto.taxTokenExpiryDate) : null,
          assignedRouteId: dto.assignedRouteId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.vehicle.created',
        entityType: 'TransportVehicle',
        entityId: vehicle.id,
        details: { registrationNumber: vehicle.registrationNumber },
      });

      return vehicle;
    });
  }

  async updateVehicle(
    tenantId: string,
    id: string,
    dto: UpdateVehicleDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const vehicle = await tx.transportVehicle.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!vehicle) {
        throw new NotFoundException('Vehicle not found');
      }

      const updated = await tx.transportVehicle.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.vehicleType ? { vehicleType: dto.vehicleType } : {}),
          ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
          ...(dto.status ? { status: dto.status } : {}),
          ...(dto.fitnessExpiryDate ? { fitnessExpiryDate: new Date(dto.fitnessExpiryDate) } : {}),
          ...(dto.insuranceExpiryDate
            ? { insuranceExpiryDate: new Date(dto.insuranceExpiryDate) }
            : {}),
          ...(dto.taxTokenExpiryDate !== undefined
            ? {
                taxTokenExpiryDate: dto.taxTokenExpiryDate
                  ? new Date(dto.taxTokenExpiryDate)
                  : null,
              }
            : {}),
          ...(dto.assignedRouteId !== undefined ? { assignedRouteId: dto.assignedRouteId } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.vehicle.updated',
        entityType: 'TransportVehicle',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async listVehicles(
    tenantId: string,
    query?: {
      q?: string | undefined;
      status?: TransportVehicleStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.TransportVehicleWhereInput = { tenantId };
      if (query?.status) where.status = query.status;
      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { registrationNumber: { contains: search, mode: 'insensitive' } },
          { assignedRoute: { name: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.transportVehicle.findMany({
          where,
          include: {
            assignedRoute: { select: { id: true, code: true, name: true } },
            tracker: {
              select: {
                id: true,
                status: true,
                imei: true,
                lastPingAt: true,
                lastLatitude: true,
                lastLongitude: true,
              },
            },
          },
          orderBy: { registrationNumber: 'asc' },
          skip,
          take: limit,
        }),
        tx.transportVehicle.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  async checkVehicleDocumentAlerts(tenantId: string): Promise<VehicleDocumentAlert[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const vehicles = await tx.transportVehicle.findMany({
        where: { tenantId, status: { not: 'OUT_OF_SERVICE' } },
      });

      const now = new Date();
      const thirtyDaysMs = 30 * 24 * 3600 * 1000;
      const alerts: VehicleDocumentAlert[] = [];

      for (const v of vehicles) {
        // 1. Fitness Expiry
        const fitnessDiff = v.fitnessExpiryDate.getTime() - now.getTime();
        const fitnessDays = Math.floor(fitnessDiff / (24 * 3600 * 1000));
        if (fitnessDiff < 0) {
          alerts.push({
            vehicleId: v.id,
            registrationNumber: v.registrationNumber,
            alertType: 'FITNESS_EXPIRED',
            expiryDate: v.fitnessExpiryDate,
            daysRemaining: fitnessDays,
          });
        } else if (fitnessDiff <= thirtyDaysMs) {
          alerts.push({
            vehicleId: v.id,
            registrationNumber: v.registrationNumber,
            alertType: 'FITNESS_EXPIRING_SOON',
            expiryDate: v.fitnessExpiryDate,
            daysRemaining: fitnessDays,
          });
        }

        // 2. Insurance Expiry
        const insuranceDiff = v.insuranceExpiryDate.getTime() - now.getTime();
        const insuranceDays = Math.floor(insuranceDiff / (24 * 3600 * 1000));
        if (insuranceDiff < 0) {
          alerts.push({
            vehicleId: v.id,
            registrationNumber: v.registrationNumber,
            alertType: 'INSURANCE_EXPIRED',
            expiryDate: v.insuranceExpiryDate,
            daysRemaining: insuranceDays,
          });
        } else if (insuranceDiff <= thirtyDaysMs) {
          alerts.push({
            vehicleId: v.id,
            registrationNumber: v.registrationNumber,
            alertType: 'INSURANCE_EXPIRING_SOON',
            expiryDate: v.insuranceExpiryDate,
            daysRemaining: insuranceDays,
          });
        }

        // 3. Tax Token Expiry (if recorded)
        if (v.taxTokenExpiryDate) {
          const taxDiff = v.taxTokenExpiryDate.getTime() - now.getTime();
          const taxDays = Math.floor(taxDiff / (24 * 3600 * 1000));
          if (taxDiff < 0) {
            alerts.push({
              vehicleId: v.id,
              registrationNumber: v.registrationNumber,
              alertType: 'TAX_EXPIRED',
              expiryDate: v.taxTokenExpiryDate,
              daysRemaining: taxDays,
            });
          }
        }
      }

      return alerts;
    });
  }

  // ==========================================================================
  // Drivers & Helpers (Sensitive Documents Encrypted)
  // ==========================================================================

  async createStaff(
    tenantId: string,
    dto: CreateTransportStaffDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const nidCipher = dto.nidNumber ? this.cipherService.encrypt(dto.nidNumber) : null;
      const drivingLicenseCipher = dto.drivingLicenseNumber
        ? this.cipherService.encrypt(dto.drivingLicenseNumber)
        : null;
      const policeVerificationCipher = dto.policeVerificationRef
        ? this.cipherService.encrypt(dto.policeVerificationRef)
        : null;
      const medicalCertificateCipher = dto.medicalCertificateRef
        ? this.cipherService.encrypt(dto.medicalCertificateRef)
        : null;

      const staff = await tx.transportStaff.create({
        data: {
          tenantId,
          type: dto.type,
          name: dto.name,
          nameBn: dto.nameBn,
          phone: dto.phone,
          licenseNumber: dto.licenseNumber,
          licenseExpiryDate: dto.licenseExpiryDate ? new Date(dto.licenseExpiryDate) : null,
          userId: dto.userId,
          nidCipher,
          drivingLicenseCipher,
          policeVerificationCipher,
          medicalCertificateCipher,
          isActive: true,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.staff.created',
        entityType: 'TransportStaff',
        entityId: staff.id,
        details: { type: staff.type, name: staff.name, phone: staff.phone },
      });

      return this.mapDecryptedStaff(staff);
    });
  }

  async updateStaff(
    tenantId: string,
    id: string,
    dto: UpdateTransportStaffDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const staff = await tx.transportStaff.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!staff) {
        throw new NotFoundException('Transport staff not found');
      }

      const nidCipher =
        dto.nidNumber !== undefined
          ? dto.nidNumber
            ? this.cipherService.encrypt(dto.nidNumber)
            : null
          : undefined;

      const drivingLicenseCipher =
        dto.drivingLicenseNumber !== undefined
          ? dto.drivingLicenseNumber
            ? this.cipherService.encrypt(dto.drivingLicenseNumber)
            : null
          : undefined;

      const policeVerificationCipher =
        dto.policeVerificationRef !== undefined
          ? dto.policeVerificationRef
            ? this.cipherService.encrypt(dto.policeVerificationRef)
            : null
          : undefined;

      const medicalCertificateCipher =
        dto.medicalCertificateRef !== undefined
          ? dto.medicalCertificateRef
            ? this.cipherService.encrypt(dto.medicalCertificateRef)
            : null
          : undefined;

      const updated = await tx.transportStaff.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.type ? { type: dto.type } : {}),
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.phone ? { phone: dto.phone } : {}),
          ...(dto.licenseNumber !== undefined ? { licenseNumber: dto.licenseNumber } : {}),
          ...(dto.licenseExpiryDate !== undefined
            ? {
                licenseExpiryDate: dto.licenseExpiryDate ? new Date(dto.licenseExpiryDate) : null,
              }
            : {}),
          ...(dto.userId !== undefined ? { userId: dto.userId } : {}),
          ...(nidCipher !== undefined ? { nidCipher } : {}),
          ...(drivingLicenseCipher !== undefined ? { drivingLicenseCipher } : {}),
          ...(policeVerificationCipher !== undefined ? { policeVerificationCipher } : {}),
          ...(medicalCertificateCipher !== undefined ? { medicalCertificateCipher } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.staff.updated',
        entityType: 'TransportStaff',
        entityId: id,
        details: { type: updated.type, name: updated.name },
      });

      return this.mapDecryptedStaff(updated);
    });
  }

  async listStaff(
    tenantId: string,
    query?: {
      type?: TransportStaffType | undefined;
      q?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
    principal?: AuthenticatedPrincipal,
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    const canViewSensitiveDocs =
      !principal ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'OWNER' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL' ||
      principal.role === 'HEADMASTER' ||
      principal.permissions?.includes('transport.manage') ||
      principal.permissions?.includes('*');

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.TransportStaffWhereInput = {
        tenantId,
        ...(query?.type ? { type: query.type } : {}),
      };
      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { nameBn: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { licenseNumber: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [list, total] = await Promise.all([
        tx.transportStaff.findMany({
          where,
          orderBy: { name: 'asc' },
          skip,
          take: limit,
        }),
        tx.transportStaff.count({ where }),
      ]);

      return {
        data: list.map((s) => this.mapDecryptedStaff(s, Boolean(canViewSensitiveDocs))),
        total,
        page,
        limit,
      };
    });
  }

  async getStaff(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const staff = await tx.transportStaff.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!staff) {
        throw new NotFoundException('Transport staff not found');
      }
      return this.mapDecryptedStaff(staff);
    });
  }

  private mapDecryptedStaff(
    staff: TransportStaff,
    includeSensitiveDocs = true,
  ): DecryptedTransportStaff {
    return {
      id: staff.id,
      tenantId: staff.tenantId,
      userId: staff.userId,
      type: staff.type,
      name: staff.name,
      nameBn: staff.nameBn,
      phone: staff.phone,
      licenseNumber: staff.licenseNumber,
      licenseExpiryDate: staff.licenseExpiryDate,
      nidNumber:
        includeSensitiveDocs && staff.nidCipher
          ? this.cipherService.decrypt(staff.nidCipher)
          : null,
      drivingLicenseNumber:
        includeSensitiveDocs && staff.drivingLicenseCipher
          ? this.cipherService.decrypt(staff.drivingLicenseCipher)
          : null,
      policeVerificationRef:
        includeSensitiveDocs && staff.policeVerificationCipher
          ? this.cipherService.decrypt(staff.policeVerificationCipher)
          : null,
      medicalCertificateRef:
        includeSensitiveDocs && staff.medicalCertificateCipher
          ? this.cipherService.decrypt(staff.medicalCertificateCipher)
          : null,
      isActive: staff.isActive,
      createdAt: staff.createdAt,
      updatedAt: staff.updatedAt,
    };
  }

  // ==========================================================================
  // Student Route & Stop Assignments
  // ==========================================================================

  async assignStudent(
    tenantId: string,
    dto: AssignStudentTransportDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate student exists in tenant
      const student = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: dto.studentId } },
      });
      if (!student) {
        throw new NotFoundException('Student not found in this tenant');
      }

      // Validate route exists
      const route = await tx.transportRoute.findUnique({
        where: { tenantId_id: { tenantId, id: dto.routeId } },
      });
      if (!route) {
        throw new NotFoundException('Transport route not found');
      }

      // Validate pickup stop belongs to this route
      const pickupStop = await tx.transportStop.findUnique({
        where: { tenantId_id: { tenantId, id: dto.pickupStopId } },
      });
      if (!pickupStop || pickupStop.routeId !== dto.routeId) {
        throw new BadRequestException('Pickup stop does not belong to the selected route');
      }

      if (dto.dropStopId) {
        const dropStop = await tx.transportStop.findUnique({
          where: { tenantId_id: { tenantId, id: dto.dropStopId } },
        });
        if (!dropStop || dropStop.routeId !== dto.routeId) {
          throw new BadRequestException('Drop stop does not belong to the selected route');
        }
      }

      const monthlyFee =
        dto.monthlyFeeMinorUnits !== undefined
          ? BigInt(dto.monthlyFeeMinorUnits)
          : route.monthlyFeeMinorUnits;

      const assignment = await tx.transportStudentAssignment.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          routeId: dto.routeId,
          pickupStopId: dto.pickupStopId,
          dropStopId: dto.dropStopId,
          direction: dto.direction,
          monthlyFeeMinorUnits: monthlyFee,
          effectiveFrom: new Date(dto.effectiveFrom),
          effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
          isActive: true,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.student.assigned',
        entityType: 'TransportStudentAssignment',
        entityId: assignment.id,
        details: {
          studentId: dto.studentId,
          routeId: dto.routeId,
          pickupStopId: dto.pickupStopId,
        },
      });

      return assignment;
    });
  }

  async listStudentAssignments(
    tenantId: string,
    query?: {
      routeId?: string | undefined;
      q?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
    principal?: AuthenticatedPrincipal,
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.TransportStudentAssignmentWhereInput = {
        tenantId,
        ...(query?.routeId ? { routeId: query.routeId } : {}),
      };

      // IDOR protection: guardians only view their own linked students' bus assignments
      if (principal?.role === 'GUARDIAN') {
        where.student = {
          guardians: { some: { guardian: { userId: principal.userId } } },
        };
      }

      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { student: { nameEn: { contains: search, mode: 'insensitive' } } },
          { student: { nameBn: { contains: search, mode: 'insensitive' } } },
          { student: { studentCode: { contains: search, mode: 'insensitive' } } },
          { route: { name: { contains: search, mode: 'insensitive' } } },
          { route: { code: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.transportStudentAssignment.findMany({
          where,
          include: {
            student: {
              select: {
                id: true,
                studentCode: true,
                nameEn: true,
                nameBn: true,
              },
            },
            route: { select: { id: true, code: true, name: true } },
            pickupStop: { select: { id: true, name: true, pickupTime: true } },
            dropStop: { select: { id: true, name: true, dropTime: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.transportStudentAssignment.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  // ==========================================================================
  // Transport Configuration
  // ==========================================================================

  async getConfig(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      let config = await tx.transportConfig.findUnique({
        where: { tenantId },
      });
      if (!config) {
        config = await tx.transportConfig.create({
          data: {
            tenantId,
            maxSpeedKmh: 60,
            lateArrivalThresholdMinutes: 15,
            trailRetentionDays: 7,
            notifyGuardiansOnBoarding: true,
            notifyGuardiansOnAlighting: true,
            notifyGuardiansOnAlerts: false,
          },
        });
      }
      return config;
    });
  }

  async updateConfig(
    tenantId: string,
    dto: UpdateTransportConfigDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      await this.getConfig(tenantId);

      const updated = await tx.transportConfig.update({
        where: { tenantId },
        data: {
          ...(dto.maxSpeedKmh !== undefined ? { maxSpeedKmh: dto.maxSpeedKmh } : {}),
          ...(dto.lateArrivalThresholdMinutes !== undefined
            ? { lateArrivalThresholdMinutes: dto.lateArrivalThresholdMinutes }
            : {}),
          ...(dto.trailRetentionDays !== undefined
            ? { trailRetentionDays: dto.trailRetentionDays }
            : {}),
          ...(dto.notifyGuardiansOnBoarding !== undefined
            ? { notifyGuardiansOnBoarding: dto.notifyGuardiansOnBoarding }
            : {}),
          ...(dto.notifyGuardiansOnAlighting !== undefined
            ? { notifyGuardiansOnAlighting: dto.notifyGuardiansOnAlighting }
            : {}),
          ...(dto.notifyGuardiansOnAlerts !== undefined
            ? { notifyGuardiansOnAlerts: dto.notifyGuardiansOnAlerts }
            : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.config.updated',
        entityType: 'TransportConfig',
        entityId: updated.id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }
}
