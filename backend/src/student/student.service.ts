import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateStudentDto,
  UpdateStudentDto,
  CreateDocumentDto,
  CreateDisciplinaryRecordDto,
  BulkImportStudentsDto,
} from './schemas/student.schema.js';
import type { PromoteStudentsDto } from './schemas/promotion.schema.js';
import type {
  CreateCertificateTemplateDto,
  GenerateBatchCertificateDto,
} from './schemas/certificate.schema.js';

@Injectable()
export class StudentService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // 1. List & 360° Profile
  // ==========================================
  async listStudents(
    schoolId: string,
    query: {
      page?: number;
      limit?: number;
      search?: string;
      classId?: string;
      sectionId?: string;
      sessionId?: string;
      status?: string;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = { schoolId };
    if (query.status) where.status = query.status;

    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { studentId: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.classId || query.sectionId || query.sessionId) {
      where.enrollments = {
        some: {
          ...(query.classId ? { classId: query.classId } : {}),
          ...(query.sectionId ? { sectionId: query.sectionId } : {}),
          ...(query.sessionId ? { sessionId: query.sessionId } : {}),
          status: 'ACTIVE',
        },
      };
    }

    const [students, total] = await Promise.all([
      this.prisma.raw.student.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          enrollments: {
            where: { status: 'ACTIVE' },
            take: 1,
            include: {
              class: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
              session: { select: { id: true, name: true } },
            },
          },
          studentGuardians: {
            where: { isPrimary: true },
            take: 1,
            include: {
              guardian: { select: { name: true, phone: true, relation: true } },
            },
          },
        },
      }),
      this.prisma.raw.student.count({ where }),
    ]);

    return {
      data: students.map((s) => {
        const activeEnrollment = s.enrollments[0] || null;
        const primaryGuardian = s.studentGuardians[0]?.guardian || null;
        return {
          id: s.id,
          studentId: s.studentId,
          name: `${s.firstName} ${s.lastName}`,
          gender: s.gender,
          bloodGroup: s.bloodGroup,
          status: s.status,
          phone: s.phone,
          activeClass: activeEnrollment?.class.name ?? 'Unassigned',
          activeSection: activeEnrollment?.section.name ?? 'Unassigned',
          rollNumber: activeEnrollment?.rollNumber ?? null,
          sessionName: activeEnrollment?.session.name ?? null,
          guardian: primaryGuardian,
        };
      }),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getStudentProfile(schoolId: string, id: string) {
    const student = await this.prisma.raw.student.findFirst({
      where: { id, schoolId },
      include: {
        enrollments: {
          orderBy: { createdAt: 'desc' },
          include: {
            class: true,
            section: true,
            session: true,
          },
        },
        studentGuardians: {
          include: {
            guardian: true,
          },
        },
        documents: {
          orderBy: { createdAt: 'desc' },
        },
        disciplinaryRecords: {
          orderBy: { date: 'desc' },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    // Sibling Detection Logic: find other students sharing any guardian phone or NID
    const guardianPhones = student.studentGuardians
      .map((sg) => sg.guardian.phone)
      .filter(Boolean);

    const guardianNids = student.studentGuardians
      .map((sg) => sg.guardian.nid)
      .filter((n): n is string => Boolean(n));

    let siblings: any[] = [];
    if (guardianPhones.length > 0 || guardianNids.length > 0) {
      const siblingGuardians = await this.prisma.raw.guardian.findMany({
        where: {
          schoolId,
          OR: [
            { phone: { in: guardianPhones } },
            ...(guardianNids.length > 0 ? [{ nid: { in: guardianNids } }] : []),
          ],
        },
        include: {
          studentGuardians: {
            where: { studentId: { not: student.id } },
            include: {
              student: {
                include: {
                  enrollments: {
                    where: { status: 'ACTIVE' },
                    include: { class: true, section: true },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      });

      const siblingMap = new Map<string, any>();
      for (const g of siblingGuardians) {
        for (const sg of g.studentGuardians) {
          const sib = sg.student;
          if (!siblingMap.has(sib.id)) {
            const activeEnr = sib.enrollments[0];
            siblingMap.set(sib.id, {
              id: sib.id,
              studentId: sib.studentId,
              name: `${sib.firstName} ${sib.lastName}`,
              gender: sib.gender,
              class: activeEnr?.class.name ?? 'Unassigned',
              section: activeEnr?.section.name ?? 'Unassigned',
              rollNumber: activeEnr?.rollNumber ?? null,
              sharedVia: g.relation,
            });
          }
        }
      }
      siblings = Array.from(siblingMap.values());
    }

    return {
      ...student,
      siblings,
    };
  }

  // ==========================================
  // 2. Manual Student Admission
  // ==========================================
  async createStudent(schoolId: string, dto: CreateStudentDto) {
    const year = new Date().getFullYear();
    const randSuffix = Math.floor(10000 + Math.random() * 90000);
    const studentId = `STD-${year}-${randSuffix}`;

    // Calculate Roll number if not specified
    let assignedRoll = dto.rollNumber;
    if (!assignedRoll) {
      const maxRoll = await this.prisma.raw.studentEnrollment.findFirst({
        where: {
          schoolId,
          sessionId: dto.sessionId,
          classId: dto.classId,
          sectionId: dto.sectionId,
        },
        orderBy: { rollNumber: 'desc' },
      });
      assignedRoll = (maxRoll?.rollNumber ?? 0) + 1;
    }

    return this.prisma.raw.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          schoolId,
          studentId,
          firstName: dto.firstName,
          lastName: dto.lastName,
          dateOfBirth: new Date(dto.dateOfBirth),
          gender: dto.gender,
          bloodGroup: dto.bloodGroup,
          religion: dto.religion,
          nationality: dto.nationality ?? 'Bangladeshi',
          birthCertificateNo: dto.birthCertificateNo,
          nationalIdNo: dto.nationalIdNo,
          phone: dto.phone,
          email: dto.email,
          presentAddress: dto.presentAddress,
          permanentAddress: dto.permanentAddress,
          photoUrl: dto.photoUrl,
          previousSchoolName: dto.previousSchoolName,
          previousSchoolTcNo: dto.previousSchoolTcNo,
          vaccineStatus: dto.vaccineStatus,
          medicalConditions: dto.medicalConditions,
          emergencyContactName: dto.emergencyContactName,
          emergencyContactPhone: dto.emergencyContactPhone,
          emergencyContactRelation: dto.emergencyContactRelation,
          status: 'ACTIVE',
        },
      });

      // Find or create primary guardian
      let guardian = await tx.guardian.findFirst({
        where: { schoolId, phone: dto.guardian.phone },
      });

      if (!guardian) {
        guardian = await tx.guardian.create({
          data: {
            schoolId,
            name: dto.guardian.name,
            phone: dto.guardian.phone,
            email: dto.guardian.email,
            relation: dto.guardian.relation,
            nid: dto.guardian.nid,
            occupation: dto.guardian.occupation,
            monthlyIncome: dto.guardian.monthlyIncome,
            address: dto.guardian.address,
          },
        });
      }

      await tx.studentGuardian.create({
        data: {
          schoolId,
          studentId: student.id,
          guardianId: guardian.id,
          isPrimary: true,
        },
      });

      const enrollment = await tx.studentEnrollment.create({
        data: {
          schoolId,
          studentId: student.id,
          sessionId: dto.sessionId,
          classId: dto.classId,
          sectionId: dto.sectionId,
          rollNumber: assignedRoll,
          status: 'ACTIVE',
        },
      });

      return { student, guardian, enrollment };
    });
  }

  async updateStudent(schoolId: string, id: string, dto: UpdateStudentDto) {
    const student = await this.prisma.raw.student.findFirst({
      where: { id, schoolId },
    });
    if (!student) throw new NotFoundException('Student not found');

    const data: any = { ...dto };
    if (dto.dateOfBirth) data.dateOfBirth = new Date(dto.dateOfBirth);

    return this.prisma.raw.student.update({
      where: { id },
      data,
    });
  }

  // ==========================================
  // 3. Document Vault & Disciplinary
  // ==========================================
  async addDocument(schoolId: string, studentId: string, dto: CreateDocumentDto) {
    const student = await this.prisma.raw.student.findFirst({
      where: { id: studentId, schoolId },
    });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.raw.studentDocument.create({
      data: {
        schoolId,
        studentId,
        title: dto.title,
        type: dto.type,
        fileUrl: dto.fileUrl,
        fileSize: dto.fileSize,
        mimeType: dto.mimeType,
      },
    });
  }

  async deleteDocument(schoolId: string, documentId: string) {
    const doc = await this.prisma.raw.studentDocument.findFirst({
      where: { id: documentId, schoolId },
    });
    if (!doc) throw new NotFoundException('Document not found');

    await this.prisma.raw.studentDocument.delete({ where: { id: documentId } });
    return { success: true, message: 'Document deleted from vault' };
  }

  async addDisciplinaryRecord(
    schoolId: string,
    studentId: string,
    dto: CreateDisciplinaryRecordDto,
    reportedById?: string,
  ) {
    const student = await this.prisma.raw.student.findFirst({
      where: { id: studentId, schoolId },
    });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.raw.studentDisciplinaryRecord.create({
      data: {
        schoolId,
        studentId,
        title: dto.title,
        description: dto.description,
        actionTaken: dto.actionTaken,
        severity: dto.severity,
        reportedById,
      },
    });
  }

  // ==========================================
  // 4. Bulk Import
  // ==========================================
  async bulkImport(schoolId: string, dto: BulkImportStudentsDto) {
    const year = new Date().getFullYear();
    let imported = 0;

    for (const item of dto.students) {
      const studentId = `STD-${year}-${Math.floor(10000 + Math.random() * 90000)}`;

      await this.prisma.raw.$transaction(async (tx) => {
        const student = await tx.student.create({
          data: {
            schoolId,
            studentId,
            firstName: item.firstName,
            lastName: item.lastName,
            gender: item.gender,
            dateOfBirth: new Date(item.dateOfBirth),
            phone: item.phone,
            presentAddress: item.presentAddress,
            status: 'ACTIVE',
          },
        });

        let guardian = await tx.guardian.findFirst({
          where: { schoolId, phone: item.fatherPhone },
        });

        if (!guardian) {
          guardian = await tx.guardian.create({
            data: {
              schoolId,
              name: item.fatherName,
              phone: item.fatherPhone,
              relation: 'FATHER',
              address: item.presentAddress,
            },
          });
        }

        await tx.studentGuardian.create({
          data: {
            schoolId,
            studentId: student.id,
            guardianId: guardian.id,
            isPrimary: true,
          },
        });

        await tx.studentEnrollment.create({
          data: {
            schoolId,
            studentId: student.id,
            sessionId: dto.sessionId,
            classId: dto.classId,
            sectionId: dto.sectionId,
            rollNumber: item.rollNumber,
            status: 'ACTIVE',
          },
        });
      });
      imported++;
    }

    return { success: true, count: imported };
  }

  // ==========================================
  // 5. Student Promotion Wizard
  // ==========================================
  async promoteStudents(schoolId: string, dto: PromoteStudentsDto) {
    const results = await this.prisma.raw.$transaction(async (tx) => {
      let promotedCount = 0;
      let retainedCount = 0;

      for (const promo of dto.promotions) {
        // 1. Update previous session enrollment
        await tx.studentEnrollment.updateMany({
          where: {
            schoolId,
            sessionId: dto.fromSessionId,
            studentId: promo.studentId,
            status: 'ACTIVE',
          },
          data: {
            status: promo.isPassed ? 'PROMOTED' : 'RETAINED',
            isPassed: promo.isPassed,
            promotionDate: new Date(),
            remarks: promo.remarks,
          },
        });

        // 2. Create new session enrollment
        await tx.studentEnrollment.create({
          data: {
            schoolId,
            studentId: promo.studentId,
            sessionId: dto.toSessionId,
            classId: dto.targetClassId,
            sectionId: dto.targetSectionId,
            rollNumber: promo.newRollNumber,
            status: 'ACTIVE',
          },
        });

        if (promo.isPassed) promotedCount++;
        else retainedCount++;
      }

      return { promotedCount, retainedCount, totalProcessed: dto.promotions.length };
    });

    return results;
  }

  // ==========================================
  // 6. Certificate & Card Studio
  // ==========================================
  async createTemplate(schoolId: string, dto: CreateCertificateTemplateDto) {
    if (dto.isDefault) {
      await this.prisma.raw.certificateTemplate.updateMany({
        where: { schoolId, type: dto.type, isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.prisma.raw.certificateTemplate.create({
      data: {
        schoolId,
        type: dto.type,
        name: dto.name,
        htmlContent: dto.htmlContent,
        orientation: dto.orientation,
        isDefault: dto.isDefault,
      },
    });
  }

  async listTemplates(schoolId: string, type?: string) {
    const where: any = { schoolId };
    if (type) where.type = type;
    return this.prisma.raw.certificateTemplate.findMany({ where });
  }

  async generateBatchCertificates(
    schoolId: string,
    dto: GenerateBatchCertificateDto,
  ) {
    const where: any = {
      schoolId,
      sessionId: dto.sessionId,
      status: 'ACTIVE',
    };
    if (dto.classId) where.classId = dto.classId;
    if (dto.sectionId) where.sectionId = dto.sectionId;
    if (dto.studentIds && dto.studentIds.length > 0) {
      where.studentId = { in: dto.studentIds };
    }

    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where,
      orderBy: { rollNumber: 'asc' },
      include: {
        student: {
          include: {
            studentGuardians: {
              where: { isPrimary: true },
              include: { guardian: true },
            },
          },
        },
        class: true,
        section: true,
        session: true,
      },
    });

    const school = await this.prisma.raw.school.findUnique({
      where: { id: schoolId },
    });

    return enrollments.map((enr) => {
      const s = enr.student;
      const g = s.studentGuardians[0]?.guardian;
      const qrPayload = `https://verify.yoursaas.com/verify?sch=${schoolId}&sid=${s.studentId}`;

      return {
        studentId: s.studentId,
        name: `${s.firstName} ${s.lastName}`,
        class: enr.class.name,
        section: enr.section.name,
        rollNumber: enr.rollNumber,
        session: enr.session.name,
        gender: s.gender,
        bloodGroup: s.bloodGroup,
        photoUrl: s.photoUrl,
        guardianName: g?.name ?? 'N/A',
        guardianPhone: g?.phone ?? 'N/A',
        schoolName: school?.name ?? 'School',
        schoolAddress: school?.address ?? '',
        qrVerificationUrl: qrPayload,
      };
    });
  }
}
