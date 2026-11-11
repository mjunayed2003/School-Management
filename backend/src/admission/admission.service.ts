import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateCircularDto,
  SubmitApplicationDto,
  PayApplicationFeeDto,
  EnterMarksDto,
  ProcessMeritListDto,
  ConvertApplicationDto,
} from './schemas/admission.schema.js';

@Injectable()
export class AdmissionService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // 1. Admission Circulars
  // ==========================================
  async createCircular(schoolId: string, dto: CreateCircularDto) {
    return this.prisma.raw.admissionCircular.create({
      data: {
        schoolId,
        sessionId: dto.sessionId,
        title: dto.title,
        applicationFee: dto.applicationFee,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        examDate: dto.examDate ? new Date(dto.examDate) : null,
        instructions: dto.instructions,
        status: 'PUBLISHED',
      },
      include: {
        session: { select: { id: true, name: true } },
      },
    });
  }

  async listCirculars(schoolId: string, publicOnly = false) {
    const where: any = { schoolId };
    if (publicOnly) {
      where.status = 'PUBLISHED';
      where.endDate = { gte: new Date() };
    }
    return this.prisma.raw.admissionCircular.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        session: { select: { id: true, name: true } },
        _count: { select: { applications: true } },
      },
    });
  }

  // ==========================================
  // 2. Online Application Submission (Public)
  // ==========================================
  async submitApplication(schoolId: string, dto: SubmitApplicationDto) {
    const circular = await this.prisma.raw.admissionCircular.findFirst({
      where: { id: dto.circularId, schoolId },
    });

    if (!circular) {
      throw new NotFoundException('Admission circular not found');
    }

    if (circular.status !== 'PUBLISHED' || circular.endDate < new Date()) {
      throw new BadRequestException('Admission circular is closed or inactive');
    }

    const year = new Date().getFullYear();
    const randSuffix = Math.floor(1000 + Math.random() * 9000);
    const applicationNo = `ADM-${year}-${randSuffix}`;

    return this.prisma.raw.admissionApplication.create({
      data: {
        schoolId,
        circularId: dto.circularId,
        applicationNo,
        applicantName: dto.applicantName,
        targetClassId: dto.targetClassId,
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        religion: dto.religion,
        bloodGroup: dto.bloodGroup,
        fatherName: dto.fatherName,
        fatherPhone: dto.fatherPhone,
        fatherNid: dto.fatherNid,
        motherName: dto.motherName,
        motherPhone: dto.motherPhone,
        motherNid: dto.motherNid,
        presentAddress: dto.presentAddress,
        permanentAddress: dto.permanentAddress,
        quota: dto.quota,
        status: 'PENDING',
        paymentStatus: Number(circular.applicationFee) === 0 ? 'PAID' : 'UNPAID',
      },
      include: {
        targetClass: { select: { id: true, name: true } },
        circular: { select: { title: true, applicationFee: true, examDate: true } },
      },
    });
  }

  async payApplicationFee(
    schoolId: string,
    applicationId: string,
    dto: PayApplicationFeeDto,
  ) {
    const app = await this.prisma.raw.admissionApplication.findFirst({
      where: { id: applicationId, schoolId },
      include: {
        circular: true,
        targetClass: true,
      },
    });

    if (!app) throw new NotFoundException('Application not found');

    const updated = await this.prisma.raw.admissionApplication.update({
      where: { id: applicationId },
      data: {
        paymentStatus: 'PAID',
        paymentTxnId: dto.paymentTxnId,
        status: 'PAID',
        admitCardDownloaded: true,
      },
      include: {
        targetClass: { select: { name: true } },
        circular: { select: { title: true, examDate: true } },
      },
    });

    return {
      message: 'Payment received. Admit card unlocked.',
      application: updated,
      admitCard: {
        applicationNo: updated.applicationNo,
        applicantName: updated.applicantName,
        targetClass: updated.targetClass.name,
        examDate: updated.circular.examDate,
        venue: 'Main Campus Exam Hall',
        instructions: 'Please bring this printed Admit Card and a valid Photo ID.',
      },
    };
  }

  // ==========================================
  // 3. Exam Marks Entry
  // ==========================================
  async enterMarks(schoolId: string, circularId: string, dto: EnterMarksDto) {
    const circular = await this.prisma.raw.admissionCircular.findFirst({
      where: { id: circularId, schoolId },
    });
    if (!circular) throw new NotFoundException('Circular not found');

    const updates = await Promise.all(
      dto.scores.map((s) =>
        this.prisma.raw.admissionApplication.updateMany({
          where: { id: s.applicationId, schoolId, circularId },
          data: {
            examMarks: s.examMarks,
            status: 'SHORTLISTED',
          },
        }),
      ),
    );

    return {
      success: true,
      updatedCount: updates.reduce((acc, u) => acc + u.count, 0),
    };
  }

  // ==========================================
  // 4. Automated Merit & Waiting List Processing (with Quota)
  // ==========================================
  async processMeritList(
    schoolId: string,
    circularId: string,
    dto: ProcessMeritListDto,
  ) {
    const where: any = {
      schoolId,
      circularId,
      paymentStatus: 'PAID',
      examMarks: { not: null },
    };
    if (dto.targetClassId) {
      where.targetClassId = dto.targetClassId;
    }

    const applicants = await this.prisma.raw.admissionApplication.findMany({
      where,
      orderBy: { examMarks: 'desc' },
      include: {
        targetClass: { select: { name: true } },
      },
    });

    if (applicants.length === 0) {
      throw new BadRequestException(
        'No eligible applicants with exam marks found for this circular',
      );
    }

    // Quota seat calculation
    const totalSeats = dto.totalSeats;
    const ffQuotaSeats = Math.round(totalSeats * (dto.freedomFighterQuotaPct / 100));
    const catchmentQuotaSeats = Math.round(totalSeats * (dto.catchmentQuotaPct / 100));
    const staffQuotaSeats = Math.round(totalSeats * (dto.staffQuotaPct / 100));
    const generalSeats = totalSeats - (ffQuotaSeats + catchmentQuotaSeats + staffQuotaSeats);

    let ffFilled = 0;
    let catchmentFilled = 0;
    let staffFilled = 0;
    let generalFilled = 0;

    const approvedIds: string[] = [];
    const waitingIds: string[] = [];

    // Assign Merit Position and Select by Quota
    for (let i = 0; i < applicants.length; i++) {
      const app = applicants[i];
      const meritPos = i + 1;

      // Update merit position in database
      await this.prisma.raw.admissionApplication.update({
        where: { id: app.id },
        data: { meritPosition: meritPos },
      });

      let isSelected = false;

      if (app.quota === 'FREEDOM_FIGHTER' && ffFilled < ffQuotaSeats) {
        approvedIds.push(app.id);
        ffFilled++;
        isSelected = true;
      } else if (app.quota === 'CATCHMENT' && catchmentFilled < catchmentQuotaSeats) {
        approvedIds.push(app.id);
        catchmentFilled++;
        isSelected = true;
      } else if (app.quota === 'STAFF' && staffFilled < staffQuotaSeats) {
        approvedIds.push(app.id);
        staffFilled++;
        isSelected = true;
      } else if (generalFilled < generalSeats) {
        approvedIds.push(app.id);
        generalFilled++;
        isSelected = true;
      }

      if (!isSelected && waitingIds.length < totalSeats) {
        waitingIds.push(app.id);
      }
    }

    // Bulk update status in DB
    if (approvedIds.length > 0) {
      await this.prisma.raw.admissionApplication.updateMany({
        where: { id: { in: approvedIds } },
        data: { status: 'APPROVED' },
      });
    }

    if (waitingIds.length > 0) {
      await this.prisma.raw.admissionApplication.updateMany({
        where: { id: { in: waitingIds } },
        data: { status: 'WAITING' },
      });
    }

    return {
      totalApplicants: applicants.length,
      totalSeats,
      quotaBreakdown: {
        freedomFighter: { quotaSeats: ffQuotaSeats, filled: ffFilled },
        catchment: { quotaSeats: catchmentQuotaSeats, filled: catchmentFilled },
        staff: { quotaSeats: staffQuotaSeats, filled: staffFilled },
        general: { quotaSeats: generalSeats, filled: generalFilled },
      },
      selectedCount: approvedIds.length,
      waitingCount: waitingIds.length,
    };
  }

  // ==========================================
  // 5. One-Click "Convert to Student" Engine
  // ==========================================
  async convertApplicantToStudent(
    schoolId: string,
    applicationId: string,
    dto: ConvertApplicationDto,
  ) {
    const app = await this.prisma.raw.admissionApplication.findFirst({
      where: { id: applicationId, schoolId },
      include: { circular: true },
    });

    if (!app) throw new NotFoundException('Application not found');

    if (app.status === 'CONVERTED') {
      throw new ConflictException('Applicant is already converted to an active student');
    }

    const section = await this.prisma.raw.section.findFirst({
      where: { id: dto.sectionId, schoolId, classId: app.targetClassId },
    });

    if (!section) {
      throw new NotFoundException('Target section not found in student class');
    }

    // Determine roll number: if provided use it, otherwise find MAX(roll) + 1
    let assignedRoll = dto.rollNumber;
    if (!assignedRoll) {
      const maxRollEnrollment = await this.prisma.raw.studentEnrollment.findFirst({
        where: {
          schoolId,
          sessionId: app.circular.sessionId,
          classId: app.targetClassId,
          sectionId: dto.sectionId,
        },
        orderBy: { rollNumber: 'desc' },
      });
      assignedRoll = (maxRollEnrollment?.rollNumber ?? 0) + 1;
    }

    const year = new Date().getFullYear();
    const randSuffix = Math.floor(10000 + Math.random() * 90000);
    const studentId = `STD-${year}-${randSuffix}`;

    return this.prisma.raw.$transaction(async (tx) => {
      // 1. Create Student record
      const names = app.applicantName.split(' ');
      const firstName = names[0];
      const lastName = names.slice(1).join(' ') || 'Student';

      const student = await tx.student.create({
        data: {
          schoolId,
          studentId,
          firstName,
          lastName,
          dateOfBirth: app.dateOfBirth,
          gender: app.gender,
          religion: app.religion,
          bloodGroup: app.bloodGroup,
          phone: app.fatherPhone,
          presentAddress: app.presentAddress,
          permanentAddress: app.permanentAddress,
          status: 'ACTIVE',
        },
      });

      // 2. Create Guardian (Father)
      let guardian = await tx.guardian.findFirst({
        where: { schoolId, phone: app.fatherPhone },
      });

      if (!guardian) {
        guardian = await tx.guardian.create({
          data: {
            schoolId,
            name: app.fatherName,
            phone: app.fatherPhone,
            nid: app.fatherNid,
            relation: 'FATHER',
            address: app.presentAddress,
          },
        });
      }

      // 3. Link Student & Guardian
      await tx.studentGuardian.create({
        data: {
          schoolId,
          studentId: student.id,
          guardianId: guardian.id,
          isPrimary: true,
        },
      });

      // 4. Create Enrollment
      const enrollment = await tx.studentEnrollment.create({
        data: {
          schoolId,
          studentId: student.id,
          sessionId: app.circular.sessionId,
          classId: app.targetClassId,
          sectionId: dto.sectionId,
          rollNumber: assignedRoll,
          status: 'ACTIVE',
        },
      });

      // 5. Update Application
      await tx.admissionApplication.update({
        where: { id: app.id },
        data: {
          status: 'CONVERTED',
          convertedStudentId: student.id,
        },
      });

      return {
        student,
        guardian,
        enrollment,
      };
    });
  }
}
