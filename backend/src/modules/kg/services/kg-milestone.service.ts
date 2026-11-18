import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import fs from 'node:fs';
import path from 'node:path';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type {
  RecordStudentMilestonesDto,
  SaveAssessmentDomainDto,
  SaveAssessmentSkillDto,
} from '../dto/kg.dto.js';
import type {
  AssessmentDomainWithSkills,
  MilestoneLevel,
  StudentMilestoneEvaluationResult,
} from '../kg.types.js';

import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';

@Injectable()
export class KgMilestoneService {
  private readonly fontDir: string;
  private cachedBengaliFontBytes: Buffer | null = null;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansService?: GuardiansPublicService,
  ) {
    this.fontDir = path.resolve(process.cwd(), 'backend', 'assets', 'fonts');
    if (!fs.existsSync(this.fontDir)) {
      this.fontDir = path.resolve(process.cwd(), 'assets', 'fonts');
    }
  }

  private getBengaliFontBytes(): Buffer | null {
    if (!this.cachedBengaliFontBytes) {
      const candidates = [
        path.join(this.fontDir, 'NotoSansBengali-Regular.ttf'),
        path.join(this.fontDir, 'NotoSansBengali-VariableFont_wdth,wght.ttf'),
        path.resolve(process.cwd(), 'frontend', 'public', 'fonts', 'NotoSansBengali-Regular.ttf'),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          this.cachedBengaliFontBytes = fs.readFileSync(p);
          break;
        }
      }
    }
    return this.cachedBengaliFontBytes;
  }

  /**
   * Initializes default KG assessment domains and skills if tenant has none.
   */
  async ensureDefaultDomains(tenantId: string): Promise<void> {
    await this.tenantDb.run(tenantId, async (tx) => {
      const count = await tx.kgAssessmentDomain.count({ where: { tenantId } });
      if (count > 0) return;

      const defaults = [
        {
          code: 'LANGUAGE',
          nameBn: 'ভাষা ও যোগাযোগ',
          nameEn: 'Language & Communication',
          displayOrder: 1,
          skills: [
            {
              titleBn: 'বাংলা বর্ণমালা চেনা ও উচ্চারণ',
              titleEn: 'Recognizes Bengali alphabets',
              order: 1,
            },
            {
              titleBn: 'সহজ নির্দেশ বুঝতে ও অনুসরণ করতে পারে',
              titleEn: 'Follows simple verbal instructions',
              order: 2,
            },
            {
              titleBn: 'নিজের অনুভূতি ও প্রয়োজন ব্যক্ত করতে পারে',
              titleEn: 'Expresses feelings and needs verbally',
              order: 3,
            },
          ],
        },
        {
          code: 'NUMERACY',
          nameBn: 'প্রাথমিক গণিত ও গণনা',
          nameEn: 'Early Numeracy & Math',
          displayOrder: 2,
          skills: [
            {
              titleBn: '১ থেকে ২০ পর্যন্ত বস্তু গণনা করতে পারে',
              titleEn: 'Counts objects up to 20',
              order: 1,
            },
            {
              titleBn: 'মৌলিক জ্যামিতিক আকার ও রঙ শনাক্তকরণ',
              titleEn: 'Identifies basic shapes and colors',
              order: 2,
            },
            {
              titleBn: 'ছোট-বড় এবং কম-বেশির ধারণা',
              titleEn: 'Understands size and quantity concepts',
              order: 3,
            },
          ],
        },
        {
          code: 'MOTOR',
          nameBn: 'শারীরিক ও মোটর দক্ষতা',
          nameEn: 'Physical & Motor Skills',
          displayOrder: 3,
          skills: [
            {
              titleBn: 'পেন্সিল ও কাঁচি সঠিকভাবে ধরা',
              titleEn: 'Pincer grasp with pencil and child scissors',
              order: 1,
            },
            {
              titleBn: 'দৌড়ানো, লাফানো ও ভারসাম্য বজায় রাখা',
              titleEn: 'Jumps, runs and maintains balance',
              order: 2,
            },
            {
              titleBn: 'পোশাক পরা ও জুতা বদলানোর প্রাথমিক দক্ষতা',
              titleEn: 'Self-care dressing and shoe changes',
              order: 3,
            },
          ],
        },
        {
          code: 'SOCIAL',
          nameBn: 'সামাজিক ও আবেগীয় বিকাশ',
          nameEn: 'Social & Emotional Development',
          displayOrder: 4,
          skills: [
            {
              titleBn: 'অন্য শিশুদের সাথে খেলনা ভাগাভাগি করা',
              titleEn: 'Shares toys and takes turns',
              order: 1,
            },
            {
              titleBn: 'সহপাঠীদের প্রতি সহানুভূতি প্রকাশ',
              titleEn: 'Shows empathy toward peers',
              order: 2,
            },
            {
              titleBn: 'শ্রেণিকক্ষের শৃঙ্খলা ও নিয়ম মেনে চলা',
              titleEn: 'Adheres to classroom routines',
              order: 3,
            },
          ],
        },
        {
          code: 'CREATIVE',
          nameBn: 'সৃজনশীলতা ও শিল্পকলা',
          nameEn: 'Creative Arts & Expression',
          displayOrder: 5,
          skills: [
            {
              titleBn: 'রংতুলি ও ক্লে দিয়ে অবাধ চিত্রাঙ্কন',
              titleEn: 'Free painting, coloring and clay play',
              order: 1,
            },
            {
              titleBn: 'ছড়া ও গানে সক্রিয় অংশগ্রহণ',
              titleEn: 'Participates in rhymes and songs',
              order: 2,
            },
          ],
        },
      ];

      for (const d of defaults) {
        const domain = await tx.kgAssessmentDomain.create({
          data: {
            tenantId,
            code: d.code,
            nameBn: d.nameBn,
            nameEn: d.nameEn,
            displayOrder: d.displayOrder,
          },
        });

        for (const s of d.skills) {
          await tx.kgAssessmentSkill.create({
            data: {
              tenantId,
              domainId: domain.id,
              titleBn: s.titleBn,
              titleEn: s.titleEn,
              displayOrder: s.order,
              isActive: true,
            },
          });
        }
      }
    });
  }

  /**
   * Lists assessment domains and their active skills.
   */
  async listDomainsWithSkills(tenantId: string): Promise<AssessmentDomainWithSkills[]> {
    await this.ensureDefaultDomains(tenantId);

    return this.tenantDb.run(tenantId, async (tx) => {
      const domains = await tx.kgAssessmentDomain.findMany({
        where: { tenantId },
        orderBy: { displayOrder: 'asc' },
      });

      const skills = await tx.kgAssessmentSkill.findMany({
        where: { tenantId, isActive: true },
        orderBy: { displayOrder: 'asc' },
      });

      return domains.map((domain) => ({
        id: domain.id,
        code: domain.code,
        nameBn: domain.nameBn,
        nameEn: domain.nameEn,
        displayOrder: domain.displayOrder,
        skills: skills
          .filter((s) => s.domainId === domain.id)
          .map((s) => ({
            id: s.id,
            domainId: s.domainId,
            titleBn: s.titleBn,
            titleEn: s.titleEn,
            description: s.description,
            displayOrder: s.displayOrder,
            isActive: s.isActive,
          })),
      }));
    });
  }

  /**
   * Saves or updates a custom assessment domain.
   */
  async saveDomain(
    tenantId: string,
    dto: SaveAssessmentDomainDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const domain = await tx.kgAssessmentDomain.upsert({
        where: { tenantId_code: { tenantId, code: dto.code.toUpperCase() } },
        create: {
          tenantId,
          code: dto.code.toUpperCase(),
          nameBn: dto.nameBn,
          nameEn: dto.nameEn,
          displayOrder: dto.displayOrder ?? 0,
        },
        update: {
          nameBn: dto.nameBn,
          nameEn: dto.nameEn,
          displayOrder: dto.displayOrder ?? 0,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'KgAssessmentDomain',
          entityId: domain.id,
          action: 'UPDATE',
          newValues: { code: domain.code, nameBn: domain.nameBn },
        });
      }

      return domain;
    });
  }

  /**
   * Saves or updates a skill within an assessment domain.
   */
  async saveSkill(
    tenantId: string,
    dto: SaveAssessmentSkillDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const skill = await tx.kgAssessmentSkill.create({
        data: {
          tenantId,
          domainId: dto.domainId,
          titleBn: dto.titleBn,
          titleEn: dto.titleEn,
          description: dto.description ?? null,
          displayOrder: dto.displayOrder ?? 0,
          isActive: dto.isActive ?? true,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'KgAssessmentSkill',
          entityId: skill.id,
          action: 'CREATE',
          newValues: { id: skill.id, titleBn: skill.titleBn },
        });
      }

      return skill;
    });
  }

  /**
   * Records student milestone evaluations for a term.
   */
  async recordStudentMilestones(
    tenantId: string,
    dto: RecordStudentMilestonesDto,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentMilestoneEvaluationResult> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (!principal.userId) {
      throw new BadRequestException('Evaluator ID required');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const results: Array<{
        skillId: string;
        domainCode: string;
        skillTitleBn: string;
        skillTitleEn: string;
        level: MilestoneLevel;
        teacherNotes?: string | null | undefined;
        evaluatedAt: string;
      }> = [];

      for (const item of dto.evaluations) {
        const skill = await tx.kgAssessmentSkill.findUnique({
          where: { tenantId_id: { tenantId, id: item.skillId } },
        });
        if (!skill) continue;

        const domain = await tx.kgAssessmentDomain.findUnique({
          where: { tenantId_id: { tenantId, id: skill.domainId } },
        });

        const milestone = await tx.kgStudentMilestone.upsert({
          where: {
            tenantId_studentId_skillId_academicYearId_termName: {
              tenantId,
              studentId: dto.studentId,
              skillId: item.skillId,
              academicYearId: dto.academicYearId,
              termName: dto.termName,
            },
          },
          create: {
            tenantId,
            studentId: dto.studentId,
            skillId: item.skillId,
            academicYearId: dto.academicYearId,
            termName: dto.termName,
            level: item.level,
            teacherNotes: item.teacherNotes ?? null,
            evaluatedById: principal.userId,
            evaluatedAt: new Date(),
          },
          update: {
            level: item.level,
            teacherNotes: item.teacherNotes ?? null,
            evaluatedById: principal.userId,
            evaluatedAt: new Date(),
          },
        });

        results.push({
          skillId: milestone.skillId,
          domainCode: domain?.code || 'SKILL',
          skillTitleBn: skill.titleBn,
          skillTitleEn: skill.titleEn,
          level: milestone.level as MilestoneLevel,
          teacherNotes: milestone.teacherNotes,
          evaluatedAt: milestone.evaluatedAt.toISOString(),
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgStudentMilestone',
        entityId: dto.studentId,
        action: 'UPDATE',
        newValues: {
          studentId: dto.studentId,
          termName: dto.termName,
          evaluationCount: dto.evaluations.length,
        },
      });

      return {
        studentId: dto.studentId,
        studentName: student.nameBn || student.nameEn,
        academicYearId: dto.academicYearId,
        termName: dto.termName,
        evaluations: results,
      };
    });
  }

  /**
   * Retrieves all milestone evaluations recorded for a student in an academic year/term.
   */
  async getStudentMilestones(
    tenantId: string,
    studentId: string,
    academicYearId?: string,
    termName?: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<StudentMilestoneEvaluationResult> {
    const student = await this.studentsService.getStudentById(tenantId, studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (principal) {
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'GUARDIAN' && this.guardiansService) {
        const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
        if (!linked.includes(studentId)) {
          throw new ForbiddenException(
            'Access denied: You may only view milestones for your linked child',
          );
        }
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: {
        tenantId: string;
        studentId: string;
        academicYearId?: string;
        termName?: string;
      } = { tenantId, studentId };
      if (academicYearId) where.academicYearId = academicYearId;
      if (termName) where.termName = termName;

      const milestones = await tx.kgStudentMilestone.findMany({
        where,
        orderBy: { evaluatedAt: 'desc' },
      });

      const skillIds = milestones.map((m) => m.skillId);
      const skills = await tx.kgAssessmentSkill.findMany({
        where: { tenantId, id: { in: skillIds } },
      });

      const domainIds = skills.map((s) => s.domainId);
      const domains = await tx.kgAssessmentDomain.findMany({
        where: { tenantId, id: { in: domainIds } },
      });

      const evaluations = milestones.map((m) => {
        const skill = skills.find((s) => s.id === m.skillId);
        const domain = domains.find((d) => d.id === skill?.domainId);
        return {
          skillId: m.skillId,
          domainCode: domain?.code || 'SKILL',
          skillTitleBn: skill?.titleBn || '',
          skillTitleEn: skill?.titleEn || '',
          level: m.level as MilestoneLevel,
          teacherNotes: m.teacherNotes,
          evaluatedAt: m.evaluatedAt.toISOString(),
        };
      });

      return {
        studentId,
        studentName: student.nameBn || student.nameEn,
        academicYearId: academicYearId || 'CURRENT',
        termName: termName || 'All Terms',
        evaluations,
      };
    });
  }

  /**
   * Generates a skill-based Milestone Progress Report PDF (no numeric GPA).
   */
  async generateMilestoneProgressReportPdf(
    tenantId: string,
    studentId: string,
    termName: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<Buffer> {
    const evaluation = await this.getStudentMilestones(
      tenantId,
      studentId,
      undefined,
      termName,
      principal,
    );

    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    const bengaliBytes = this.getBengaliFontBytes();
    const customFont = bengaliBytes
      ? await pdfDoc.embedFont(bengaliBytes)
      : await pdfDoc.embedFont(StandardFonts.Helvetica);
    const standardFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const page = pdfDoc.addPage([595.28, 841.89]); // A4 Portrait
    const { width, height } = page.getSize();

    // 1. Header Banner
    page.drawRectangle({
      x: 30,
      y: height - 100,
      width: width - 60,
      height: 70,
      color: rgb(0.93, 0.96, 1.0),
    });

    page.drawText('KINDERGARTEN MILESTONE PROGRESS REPORT', {
      x: 50,
      y: height - 60,
      size: 14,
      font: boldFont,
      color: rgb(0.12, 0.28, 0.53),
    });

    page.drawText(
      `Student: ${evaluation.studentName}   |   Term: ${termName}   |   Assessment: Skill-Based (No GPA)`,
      {
        x: 50,
        y: height - 85,
        size: 10,
        font: customFont,
        color: rgb(0.2, 0.2, 0.2),
      },
    );

    // 2. Performance Legend
    page.drawText(
      'Level Scale: [EMERGING (E)] - Beginning to practice   |   [DEVELOPING (D)] - Demonstrates with support   |   [ACHIEVED (A)] - Independent mastery',
      {
        x: 40,
        y: height - 125,
        size: 8,
        font: standardFont,
        color: rgb(0.35, 0.35, 0.35),
      },
    );

    // 3. Evaluations Table
    let currentY = height - 160;

    page.drawRectangle({
      x: 35,
      y: currentY - 5,
      width: width - 70,
      height: 22,
      color: rgb(0.15, 0.35, 0.65),
    });

    page.drawText('DOMAIN / SKILL', {
      x: 45,
      y: currentY + 2,
      size: 9,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    page.drawText('LEVEL', {
      x: 380,
      y: currentY + 2,
      size: 9,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    page.drawText('TEACHER REMARKS', {
      x: 450,
      y: currentY + 2,
      size: 9,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    currentY -= 25;

    for (const ev of evaluation.evaluations) {
      if (currentY < 60) break;

      const levelColor =
        ev.level === 'ACHIEVED'
          ? rgb(0.1, 0.6, 0.2)
          : ev.level === 'DEVELOPING'
            ? rgb(0.85, 0.55, 0.1)
            : rgb(0.5, 0.5, 0.5);

      const skillText = ev.skillTitleBn || ev.skillTitleEn || 'Skill item';

      page.drawText(`[${ev.domainCode}] ${skillText.substring(0, 45)}`, {
        x: 45,
        y: currentY,
        size: 9,
        font: customFont,
        color: rgb(0.1, 0.1, 0.1),
      });

      page.drawText(ev.level, {
        x: 380,
        y: currentY,
        size: 9,
        font: boldFont,
        color: levelColor,
      });

      page.drawText(ev.teacherNotes ? ev.teacherNotes.substring(0, 20) : '-', {
        x: 450,
        y: currentY,
        size: 8,
        font: customFont,
        color: rgb(0.3, 0.3, 0.3),
      });

      currentY -= 22;
    }

    // 4. Footer Note
    page.drawText(
      'This progress assessment evaluates early developmental milestones without numerical ranking or GPA scores.',
      {
        x: 40,
        y: 35,
        size: 8,
        font: standardFont,
        color: rgb(0.5, 0.5, 0.5),
      },
    );

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}
