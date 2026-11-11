import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateChapterDto,
  CreateLessonPlanDto,
  CompleteLessonPlanDto,
} from './schemas/syllabus.schema.js';

@Injectable()
export class SyllabusService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // 1. Syllabus Chapters
  // ==========================================
  async createChapter(schoolId: string, dto: CreateChapterDto) {
    const existing = await this.prisma.raw.syllabusChapter.findFirst({
      where: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        chapterNo: dto.chapterNo,
      },
    });

    if (existing) {
      throw new ConflictException(
        `Chapter ${dto.chapterNo} already exists for this subject`,
      );
    }

    return this.prisma.raw.syllabusChapter.create({
      data: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        chapterNo: dto.chapterNo,
        title: dto.title,
        description: dto.description,
        totalEstimatedPeriods: dto.totalEstimatedPeriods ?? 5,
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
      },
    });
  }

  async listChapters(schoolId: string, classId?: string, subjectId?: string) {
    const where: any = { schoolId };
    if (classId) where.classId = classId;
    if (subjectId) where.subjectId = subjectId;

    return this.prisma.raw.syllabusChapter.findMany({
      where,
      orderBy: [{ classId: 'asc' }, { subjectId: 'asc' }, { chapterNo: 'asc' }],
      include: {
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
        lessonPlans: {
          orderBy: { plannedDate: 'asc' },
          include: {
            teacher: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
  }

  // ==========================================
  // 2. Lesson Plans
  // ==========================================
  async createLessonPlan(
    schoolId: string,
    teacherId: string,
    dto: CreateLessonPlanDto,
  ) {
    const chapter = await this.prisma.raw.syllabusChapter.findFirst({
      where: { id: dto.chapterId, schoolId },
    });
    if (!chapter) throw new NotFoundException('Syllabus chapter not found');

    return this.prisma.raw.lessonPlan.create({
      data: {
        schoolId,
        chapterId: dto.chapterId,
        teacherId,
        topic: dto.topic,
        plannedDate: new Date(dto.plannedDate),
        periodNo: dto.periodNo,
        notes: dto.notes,
        status: 'PLANNED',
      },
      include: {
        chapter: true,
        teacher: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async completeLessonPlan(
    schoolId: string,
    id: string,
    dto: CompleteLessonPlanDto,
  ) {
    const lesson = await this.prisma.raw.lessonPlan.findFirst({
      where: { id, schoolId },
    });
    if (!lesson) throw new NotFoundException('Lesson plan not found');

    const updated = await this.prisma.raw.lessonPlan.update({
      where: { id },
      data: {
        status: dto.status ?? 'COMPLETED',
        actualCompletedDate: dto.actualCompletedDate
          ? new Date(dto.actualCompletedDate)
          : new Date(),
        teacherRemarks: dto.teacherRemarks,
      },
    });

    // Check if all lessons in this chapter are completed
    const remainingIncomplete = await this.prisma.raw.lessonPlan.count({
      where: {
        chapterId: lesson.chapterId,
        status: { not: 'COMPLETED' },
      },
    });

    if (remainingIncomplete === 0) {
      await this.prisma.raw.syllabusChapter.update({
        where: { id: lesson.chapterId },
        data: {
          isCompleted: true,
          completedAt: new Date(),
        },
      });
    }

    return updated;
  }

  // ==========================================
  // 3. Principal's Syllabus Progress Dashboard
  // ==========================================
  async getProgressDashboard(
    schoolId: string,
    classId?: string,
    subjectId?: string,
  ) {
    const where: any = { schoolId };
    if (classId) where.classId = classId;
    if (subjectId) where.subjectId = subjectId;

    const chapters = await this.prisma.raw.syllabusChapter.findMany({
      where,
      include: {
        class: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        lessonPlans: {
          include: {
            teacher: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    // Group progress by Subject & Class
    const progressMap = new Map<string, any>();
    const now = new Date();

    for (const ch of chapters) {
      const key = `${ch.classId}_${ch.subjectId}`;
      if (!progressMap.has(key)) {
        progressMap.set(key, {
          classId: ch.class.id,
          className: ch.class.name,
          subjectId: ch.subject.id,
          subjectName: ch.subject.name,
          subjectCode: ch.subject.code,
          totalChapters: 0,
          completedChapters: 0,
          totalLessons: 0,
          completedLessons: 0,
          delayedLessons: 0,
          completionPercentage: 0,
        });
      }

      const item = progressMap.get(key);
      item.totalChapters += 1;
      if (ch.isCompleted) {
        item.completedChapters += 1;
      }

      for (const lp of ch.lessonPlans) {
        item.totalLessons += 1;
        if (lp.status === 'COMPLETED') {
          item.completedLessons += 1;
        } else if (lp.plannedDate < now) {
          item.delayedLessons += 1;
        }
      }
    }

    const summary = Array.from(progressMap.values()).map((item) => {
      const percentage =
        item.totalChapters > 0
          ? Math.round((item.completedChapters / item.totalChapters) * 100)
          : item.totalLessons > 0
            ? Math.round((item.completedLessons / item.totalLessons) * 100)
            : 0;

      return {
        ...item,
        completionPercentage: percentage,
      };
    });

    const totalChaptersAll = summary.reduce((acc, s) => acc + s.totalChapters, 0);
    const completedChaptersAll = summary.reduce(
      (acc, s) => acc + s.completedChapters,
      0,
    );
    const overallProgress =
      totalChaptersAll > 0
        ? Math.round((completedChaptersAll / totalChaptersAll) * 100)
        : 0;

    return {
      overallProgressPercentage: overallProgress,
      totalSubjectsTracked: summary.length,
      subjects: summary,
    };
  }
}

