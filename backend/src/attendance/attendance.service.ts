import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  BulkStudentAttendanceDto,
  BulkStaffAttendanceDto,
  BulkSubjectAttendanceDto,
  RegisterBiometricDeviceDto,
  BiometricPunchWebhookDto,
  CreateHolidayDto,
  TriggerAbsentSmsDto,
} from './schemas/attendance.schema.js';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeDate(dateStr: string): Date {
    const d = new Date(dateStr);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  // ==========================================
  // 1. Fast Teacher UI - Bulk Student Attendance
  // ==========================================
  async recordStudentAttendanceBulk(
    schoolId: string,
    markedById: string,
    dto: BulkStudentAttendanceDto,
  ) {
    const targetDate = this.normalizeDate(dto.date);

    // Verify section exists in school
    const section = await this.prisma.raw.section.findFirst({
      where: { id: dto.sectionId, classId: dto.classId, schoolId },
    });
    if (!section) {
      throw new NotFoundException('Section not found in this class');
    }

    // Check holiday status
    const holiday = await this.prisma.raw.holiday.findFirst({
      where: {
        schoolId,
        startDate: { lte: targetDate },
        endDate: { gte: targetDate },
      },
    });

    // Fetch all active enrolled students in this section
    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: {
        schoolId,
        sessionId: dto.sessionId,
        classId: dto.classId,
        sectionId: dto.sectionId,
        status: 'ACTIVE',
      },
      include: {
        student: { select: { id: true, studentId: true, firstName: true, lastName: true } },
      },
    });

    if (enrollments.length === 0) {
      throw new BadRequestException('No active students found in this section');
    }

    const overrideMap = new Map(dto.overrides.map((o) => [o.studentId, o]));

    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;

    await this.prisma.raw.$transaction(async (tx) => {
      for (const enr of enrollments) {
        const studentId = enr.studentId;
        const override = overrideMap.get(studentId);
        const status = override?.status ?? dto.defaultStatus;
        const remarks = override?.remarks ?? (holiday ? `Holiday: ${holiday.title}` : null);
        const lateMinutes = override?.lateMinutes ?? 0;

        if (status === 'PRESENT') presentCount++;
        else if (status === 'ABSENT') absentCount++;
        else if (status === 'LATE') lateCount++;

        // Upsert attendance record
        const existing = await tx.studentAttendance.findUnique({
          where: {
            schoolId_studentId_date: {
              schoolId,
              studentId,
              date: targetDate,
            },
          },
        });

        if (existing) {
          await tx.studentAttendance.update({
            where: { id: existing.id },
            data: {
              status,
              lateMinutes,
              remarks,
              source: dto.source,
              markedById,
            },
          });
        } else {
          await tx.studentAttendance.create({
            data: {
              schoolId,
              studentId,
              sessionId: dto.sessionId,
              classId: dto.classId,
              sectionId: dto.sectionId,
              date: targetDate,
              status,
              lateMinutes,
              remarks,
              source: dto.source,
              markedById,
            },
          });
        }
      }
    });

    return {
      success: true,
      date: dto.date,
      holiday: holiday ? holiday.title : null,
      totalStudents: enrollments.length,
      presentCount,
      absentCount,
      lateCount,
    };
  }

  // ==========================================
  // 2. Get Section Attendance Sheet
  // ==========================================
  async getSectionAttendanceSheet(
    schoolId: string,
    sessionId: string,
    classId: string,
    sectionId: string,
    dateStr: string,
  ) {
    const targetDate = this.normalizeDate(dateStr);

    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: {
        schoolId,
        sessionId,
        classId,
        sectionId,
        status: 'ACTIVE',
      },
      orderBy: { rollNumber: 'asc' },
      include: {
        student: {
          select: {
            id: true,
            studentId: true,
            firstName: true,
            lastName: true,
            gender: true,
            photoUrl: true,
          },
        },
      },
    });

    const attendances = await this.prisma.raw.studentAttendance.findMany({
      where: {
        schoolId,
        sessionId,
        classId,
        sectionId,
        date: targetDate,
      },
    });

    const attMap = new Map(attendances.map((a) => [a.studentId, a]));

    const sheet = enrollments.map((enr) => {
      const att = attMap.get(enr.studentId);
      return {
        studentId: enr.studentId,
        studentIdCode: enr.student.studentId,
        rollNumber: enr.rollNumber,
        name: `${enr.student.firstName} ${enr.student.lastName}`,
        gender: enr.student.gender,
        photoUrl: enr.student.photoUrl,
        status: att?.status ?? 'UNMARKED',
        inTime: att?.inTime ?? null,
        outTime: att?.outTime ?? null,
        lateMinutes: att?.lateMinutes ?? 0,
        remarks: att?.remarks ?? null,
        source: att?.source ?? null,
      };
    });

    return {
      date: dateStr,
      totalEnrolled: enrollments.length,
      markedCount: attendances.length,
      sheet,
    };
  }

  // ==========================================
  // 3. Staff Attendance
  // ==========================================
  async recordStaffAttendance(
    schoolId: string,
    markedById: string,
    dto: BulkStaffAttendanceDto,
  ) {
    const targetDate = this.normalizeDate(dto.date);

    await this.prisma.raw.$transaction(async (tx) => {
      for (const rec of dto.records) {
        const existing = await tx.staffAttendance.findUnique({
          where: {
            schoolId_staffId_date: {
              schoolId,
              staffId: rec.staffId,
              date: targetDate,
            },
          },
        });

        if (existing) {
          await tx.staffAttendance.update({
            where: { id: existing.id },
            data: {
              status: rec.status,
              inTime: rec.inTime ? new Date(rec.inTime) : existing.inTime,
              outTime: rec.outTime ? new Date(rec.outTime) : existing.outTime,
              lateMinutes: rec.lateMinutes ?? existing.lateMinutes,
              earlyLeaveMinutes: rec.earlyLeaveMinutes ?? existing.earlyLeaveMinutes,
              remarks: rec.remarks ?? existing.remarks,
              source: dto.source,
              markedById,
            },
          });
        } else {
          await tx.staffAttendance.create({
            data: {
              schoolId,
              staffId: rec.staffId,
              date: targetDate,
              status: rec.status,
              inTime: rec.inTime ? new Date(rec.inTime) : null,
              outTime: rec.outTime ? new Date(rec.outTime) : null,
              lateMinutes: rec.lateMinutes ?? 0,
              earlyLeaveMinutes: rec.earlyLeaveMinutes ?? 0,
              remarks: rec.remarks,
              source: dto.source,
              markedById,
            },
          });
        }
      }
    });

    return { success: true, processedCount: dto.records.length, date: dto.date };
  }

  // ==========================================
  // 4. Subject-Wise Attendance (Colleges & Higher Classes)
  // ==========================================
  async recordSubjectAttendance(
    schoolId: string,
    markedById: string,
    dto: BulkSubjectAttendanceDto,
  ) {
    const targetDate = this.normalizeDate(dto.date);

    await this.prisma.raw.$transaction(async (tx) => {
      for (const rec of dto.records) {
        const existing = await tx.subjectAttendance.findUnique({
          where: {
            schoolId_studentId_subjectId_date_periodNo: {
              schoolId,
              studentId: rec.studentId,
              subjectId: dto.subjectId,
              date: targetDate,
              periodNo: dto.periodNo,
            },
          },
        });

        if (existing) {
          await tx.subjectAttendance.update({
            where: { id: existing.id },
            data: {
              status: rec.status,
              remarks: rec.remarks,
              markedById,
            },
          });
        } else {
          await tx.subjectAttendance.create({
            data: {
              schoolId,
              studentId: rec.studentId,
              classId: dto.classId,
              sectionId: dto.sectionId,
              subjectId: dto.subjectId,
              date: targetDate,
              periodNo: dto.periodNo,
              status: rec.status,
              remarks: rec.remarks,
              markedById,
            },
          });
        }
      }
    });

    return {
      success: true,
      periodNo: dto.periodNo,
      recordsRecorded: dto.records.length,
    };
  }

  // ==========================================
  // 5. Biometric Devices Management
  // ==========================================
  async registerDevice(schoolId: string, dto: RegisterBiometricDeviceDto) {
    return this.prisma.raw.biometricDevice.create({
      data: {
        schoolId,
        name: dto.name,
        deviceType: dto.deviceType,
        deviceIdentifier: dto.deviceIdentifier,
        apiKey: dto.apiKey,
        location: dto.location,
        status: 'ONLINE',
        lastHeartbeatAt: new Date(),
      },
    });
  }

  async listDevices(schoolId: string) {
    return this.prisma.raw.biometricDevice.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { rawLogs: true } },
      },
    });
  }

  // ==========================================
  // 6. Biometric Punch Webhook Ingestion & Shift Processing
  // ==========================================
  async processBiometricWebhook(dto: BiometricPunchWebhookDto) {
    const device = await this.prisma.raw.biometricDevice.findFirst({
      where: {
        deviceIdentifier: dto.deviceIdentifier,
        apiKey: dto.apiKey,
      },
    });

    if (!device) {
      throw new UnauthorizedException('Invalid device identifier or API credentials');
    }

    // Update device heartbeat
    await this.prisma.raw.biometricDevice.update({
      where: { id: device.id },
      data: { lastHeartbeatAt: new Date(), status: 'ONLINE' },
    });

    const schoolId = device.schoolId;
    let processedCount = 0;

    for (const punch of dto.punches) {
      const punchTime = new Date(punch.punchTime);
      const punchDate = new Date(
        Date.UTC(punchTime.getUTCFullYear(), punchTime.getUTCMonth(), punchTime.getUTCDate()),
      );

      // 1. Create raw log entry
      const rawLog = await this.prisma.raw.attendanceRawLog.create({
        data: {
          schoolId,
          deviceId: device.id,
          rawPunchTime: punchTime,
          cardOrUserId: punch.cardOrUserId,
          punchType: punch.punchType,
          processedStatus: 'PENDING',
        },
      });

      try {
        // 2. Check if cardOrUserId matches a Student
        const student = await this.prisma.raw.student.findFirst({
          where: {
            schoolId,
            OR: [
              { studentId: punch.cardOrUserId },
              { nationalIdNo: punch.cardOrUserId },
              { birthCertificateNo: punch.cardOrUserId },
            ],
          },
          include: {
            enrollments: {
              where: { status: 'ACTIVE' },
              include: {
                section: { include: { shift: true } },
              },
              take: 1,
            },
          },
        });

        if (student && student.enrollments.length > 0) {
          const enr = student.enrollments[0];
          const shift = enr.section.shift;

          const existingAtt = await this.prisma.raw.studentAttendance.findUnique({
            where: {
              schoolId_studentId_date: {
                schoolId,
                studentId: student.id,
                date: punchDate,
              },
            },
          });

          if (!existingAtt) {
            // First punch -> Check Late status
            let isLate = false;
            let lateMins = 0;

            if (shift && shift.startTime) {
              const [shiftH, shiftM] = shift.startTime.split(':').map(Number);
              const shiftStart = new Date(punchTime);
              shiftStart.setUTCHours(shiftH, shiftM, 0, 0);

              // Grace period: 15 minutes
              const gracePeriodMs = 15 * 60 * 1000;
              const threshold = shiftStart.getTime() + gracePeriodMs;

              if (punchTime.getTime() > threshold) {
                isLate = true;
                lateMins = Math.floor((punchTime.getTime() - shiftStart.getTime()) / (60 * 1000));
              }
            }

            await this.prisma.raw.studentAttendance.create({
              data: {
                schoolId,
                studentId: student.id,
                sessionId: enr.sessionId,
                classId: enr.classId,
                sectionId: enr.sectionId,
                date: punchDate,
                status: isLate ? 'LATE' : 'PRESENT',
                inTime: punchTime,
                lateMinutes: lateMins,
                source: 'BIOMETRIC_DEVICE',
              },
            });
          } else {
            // Second / Later punch -> Update outTime
            await this.prisma.raw.studentAttendance.update({
              where: { id: existingAtt.id },
              data: {
                outTime: punchTime,
              },
            });
          }

          await this.prisma.raw.attendanceRawLog.update({
            where: { id: rawLog.id },
            data: { processedStatus: 'PROCESSED' },
          });
          processedCount++;
          continue;
        }

        // 3. Check if cardOrUserId matches a Staff Member (User)
        const staff = await this.prisma.raw.user.findFirst({
          where: {
            schoolId,
            OR: [{ id: punch.cardOrUserId }, { phone: punch.cardOrUserId }],
          },
        });

        if (staff) {
          const existingStaffAtt = await this.prisma.raw.staffAttendance.findUnique({
            where: {
              schoolId_staffId_date: {
                schoolId,
                staffId: staff.id,
                date: punchDate,
              },
            },
          });

          if (!existingStaffAtt) {
            await this.prisma.raw.staffAttendance.create({
              data: {
                schoolId,
                staffId: staff.id,
                date: punchDate,
                status: 'PRESENT',
                inTime: punchTime,
                source: 'BIOMETRIC_DEVICE',
              },
            });
          } else {
            await this.prisma.raw.staffAttendance.update({
              where: { id: existingStaffAtt.id },
              data: { outTime: punchTime },
            });
          }

          await this.prisma.raw.attendanceRawLog.update({
            where: { id: rawLog.id },
            data: { processedStatus: 'PROCESSED' },
          });
          processedCount++;
          continue;
        }

        // Unknown card or user
        await this.prisma.raw.attendanceRawLog.update({
          where: { id: rawLog.id },
          data: {
            processedStatus: 'FAILED',
            errorMessage: 'Unrecognized card/user identifier',
          },
        });
      } catch (err: any) {
        await this.prisma.raw.attendanceRawLog.update({
          where: { id: rawLog.id },
          data: {
            processedStatus: 'FAILED',
            errorMessage: err?.message ?? 'Processing error',
          },
        });
      }
    }

    return {
      success: true,
      deviceId: device.id,
      totalReceived: dto.punches.length,
      processedCount,
    };
  }

  // ==========================================
  // 7. Automated Absent SMS Alert Dispatcher
  // ==========================================
  async triggerAbsentSmsAlerts(schoolId: string, dto: TriggerAbsentSmsDto) {
    const targetDate = this.normalizeDate(dto.date);

    const where: any = {
      schoolId,
      date: targetDate,
      status: 'ABSENT',
      isSmsSent: false,
    };
    if (dto.sessionId) where.sessionId = dto.sessionId;
    if (dto.classId) where.classId = dto.classId;
    if (dto.sectionId) where.sectionId = dto.sectionId;

    const absentees = await this.prisma.raw.studentAttendance.findMany({
      where,
      include: {
        student: {
          include: {
            studentGuardians: {
              where: { isPrimary: true },
              include: { guardian: true },
            },
          },
        },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    if (absentees.length === 0) {
      return {
        message: 'No unsent absent alerts found for this date',
        dispatchedCount: 0,
      };
    }

    // Filter recipients with valid phone numbers
    const validRecipients = absentees.filter(
      (a) => a.student.studentGuardians[0]?.guardian.phone,
    );

    if (validRecipients.length === 0) {
      return {
        message: 'No guardian phone numbers found for absentees',
        dispatchedCount: 0,
      };
    }

    // Check school SMS wallet
    const wallet = await this.prisma.raw.smsWallet.findUnique({
      where: { schoolId },
    });

    if (!wallet || wallet.balance < validRecipients.length) {
      throw new BadRequestException(
        `Insufficient SMS balance. Required: ${validRecipients.length}, Available: ${wallet?.balance ?? 0}`,
      );
    }

    const school = await this.prisma.raw.school.findUnique({
      where: { id: schoolId },
      select: { name: true },
    });

    // Deduct credits and update attendance records atomically
    await this.prisma.raw.$transaction(async (tx) => {
      // 1. Deduct wallet
      await tx.smsWallet.update({
        where: { schoolId },
        data: { balance: { decrement: validRecipients.length } },
      });

      // 2. Record SMS transaction
      await tx.smsTransaction.create({
        data: {
          schoolId,
          smsWalletId: wallet.id,
          type: 'DEBIT',
          amount: validRecipients.length,
          balanceBefore: wallet.balance,
          balanceAfter: wallet.balance - validRecipients.length,
          description: `Absent SMS alert for ${validRecipients.length} students on ${dto.date}`,
        },
      });

      // 3. Mark attendance records as sent
      const ids = validRecipients.map((v) => v.id);
      await tx.studentAttendance.updateMany({
        where: { id: { in: ids } },
        data: { isSmsSent: true },
      });
    });

    return {
      success: true,
      schoolName: school?.name ?? 'School',
      date: dto.date,
      dispatchedCount: validRecipients.length,
      remainingSmsBalance: wallet.balance - validRecipients.length,
    };
  }

  // ==========================================
  // 8. Monthly Attendance Register Matrix
  // ==========================================
  async getMonthlyAttendanceMatrix(
    schoolId: string,
    query: {
      sessionId: string;
      classId: string;
      sectionId: string;
      year: number;
      month: number;
    },
  ) {
    const year = Number(query.year);
    const month = Number(query.month); // 1-indexed (1 to 12)

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const endDate = new Date(Date.UTC(year, month - 1, daysInMonth));

    // Get all enrolled students
    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: {
        schoolId,
        sessionId: query.sessionId,
        classId: query.classId,
        sectionId: query.sectionId,
        status: 'ACTIVE',
      },
      orderBy: { rollNumber: 'asc' },
      include: {
        student: { select: { id: true, studentId: true, firstName: true, lastName: true } },
      },
    });

    // Get all attendance logs for the month
    const attendances = await this.prisma.raw.studentAttendance.findMany({
      where: {
        schoolId,
        sessionId: query.sessionId,
        classId: query.classId,
        sectionId: query.sectionId,
        date: { gte: startDate, lte: endDate },
      },
    });

    // Get holidays in this month
    const holidays = await this.prisma.raw.holiday.findMany({
      where: {
        schoolId,
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });

    // Index attendances by studentId -> dayOfMonth -> status
    const attMap = new Map<string, Map<number, string>>();
    for (const a of attendances) {
      const day = new Date(a.date).getUTCDate();
      if (!attMap.has(a.studentId)) attMap.set(a.studentId, new Map());
      attMap.get(a.studentId)!.set(day, a.status);
    }

    const holidayDays = new Set<number>();
    for (const h of holidays) {
      const start = Math.max(1, new Date(h.startDate).getUTCDate());
      const end = Math.min(daysInMonth, new Date(h.endDate).getUTCDate());
      for (let d = start; d <= end; d++) holidayDays.add(d);
    }

    const rows = enrollments.map((enr) => {
      const studentDays = attMap.get(enr.studentId) || new Map();
      const dailyStatus: Record<number, string> = {};

      let presentCount = 0;
      let absentCount = 0;
      let lateCount = 0;

      for (let day = 1; day <= daysInMonth; day++) {
        const status = studentDays.get(day);
        if (status) {
          dailyStatus[day] = status[0]; // P, A, L
          if (status === 'PRESENT') presentCount++;
          else if (status === 'ABSENT') absentCount++;
          else if (status === 'LATE') {
            lateCount++;
            presentCount++;
          }
        } else if (holidayDays.has(day)) {
          dailyStatus[day] = 'H';
        } else {
          dailyStatus[day] = '-';
        }
      }

      const totalWorkingDays = presentCount + absentCount;
      const attendancePercentage =
        totalWorkingDays > 0 ? Number(((presentCount / totalWorkingDays) * 100).toFixed(1)) : 0;

      return {
        studentId: enr.studentId,
        studentIdCode: enr.student.studentId,
        rollNumber: enr.rollNumber,
        name: `${enr.student.firstName} ${enr.student.lastName}`,
        dailyStatus,
        summary: {
          present: presentCount,
          absent: absentCount,
          late: lateCount,
          percentage: attendancePercentage,
        },
      };
    });

    return {
      year,
      month,
      daysInMonth,
      totalStudents: enrollments.length,
      matrix: rows,
    };
  }

  // ==========================================
  // 9. Dashboard Attendance Overview
  // ==========================================
  async getTodayAttendanceStats(schoolId: string, dateStr?: string) {
    const targetDate = dateStr ? this.normalizeDate(dateStr) : this.normalizeDate(new Date().toISOString());

    const [totalStudents, studentAtt, staffAtt, totalStaff] = await Promise.all([
      this.prisma.raw.studentEnrollment.count({
        where: { schoolId, status: 'ACTIVE' },
      }),
      this.prisma.raw.studentAttendance.groupBy({
        by: ['status'],
        where: { schoolId, date: targetDate },
        _count: { status: true },
      }),
      this.prisma.raw.staffAttendance.groupBy({
        by: ['status'],
        where: { schoolId, date: targetDate },
        _count: { status: true },
      }),
      this.prisma.raw.user.count({
        where: { schoolId, status: 'ACTIVE' },
      }),
    ]);

    let presentStudents = 0;
    let absentStudents = 0;
    let lateStudents = 0;

    for (const s of studentAtt) {
      if (s.status === 'PRESENT') presentStudents += s._count.status;
      else if (s.status === 'ABSENT') absentStudents += s._count.status;
      else if (s.status === 'LATE') lateStudents += s._count.status;
    }

    let presentStaff = 0;
    for (const s of staffAtt) {
      if (s.status === 'PRESENT' || s.status === 'LATE') presentStaff += s._count.status;
    }

    const studentAttPercentage =
      totalStudents > 0
        ? Number((((presentStudents + lateStudents) / totalStudents) * 100).toFixed(1))
        : 0;

    const staffAttPercentage =
      totalStaff > 0 ? Number(((presentStaff / totalStaff) * 100).toFixed(1)) : 0;

    return {
      date: targetDate.toISOString().split('T')[0],
      students: {
        total: totalStudents,
        present: presentStudents,
        absent: absentStudents,
        late: lateStudents,
        attendancePercentage: studentAttPercentage,
      },
      staff: {
        total: totalStaff,
        present: presentStaff,
        attendancePercentage: staffAttPercentage,
      },
    };
  }

  // ==========================================
  // 10. Holidays CRUD
  // ==========================================
  async createHoliday(schoolId: string, dto: CreateHolidayDto) {
    return this.prisma.raw.holiday.create({
      data: {
        schoolId,
        sessionId: dto.sessionId,
        title: dto.title,
        startDate: this.normalizeDate(dto.startDate),
        endDate: this.normalizeDate(dto.endDate),
        type: dto.type,
        description: dto.description,
      },
    });
  }

  async listHolidays(schoolId: string, sessionId?: string) {
    const where: any = { schoolId };
    if (sessionId) where.sessionId = sessionId;
    return this.prisma.raw.holiday.findMany({
      where,
      orderBy: { startDate: 'asc' },
    });
  }
}
