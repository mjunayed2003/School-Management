import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { GeminiService } from './gemini.service.js';
import type {
  GenerateQuestionsDto,
  GenerateLessonPlanDto,
  PredictAtRiskDto,
  ResolveRiskAlertDto,
  GenerateRemarksDto,
  ParentBotQueryDto,
} from './schemas/ai.schema.js';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
  ) {}

  /**
   * 1. AI Question Paper Generator
   */
  async generateQuestions(schoolId: string, userId: string, dto: GenerateQuestionsDto) {
    const [cls, subject] = await Promise.all([
      this.prisma.class.findFirst({ where: { id: dto.classId, schoolId } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, schoolId } }),
    ]);

    if (!cls || !subject) {
      throw new NotFoundException('Class or Subject not found');
    }

    const prompt = `You are an expert curriculum developer and teacher in Bangladesh.
Generate ${dto.count} ${dto.difficulty} difficulty ${dto.questionType} questions for:
- Class: ${cls.name}
- Subject: ${subject.name} (${subject.code})
- Chapter/Topic: ${dto.chapter || 'All Chapters'}
- Language: ${dto.language === 'BN' ? 'Bengali (বাংলা)' : 'English'}

For MCQ questions, return a JSON array of objects with the structure:
[
  {
    "question": "Question text in specified language",
    "type": "${dto.questionType}",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": "Exact matching string of the correct option",
    "explanation": "Brief explanation of why this answer is correct",
    "marks": 1,
    "difficulty": "${dto.difficulty}"
  }
]
`;

    const { data: generatedQuestions, tokensUsed } = await this.gemini.generateJson<any[]>(
      prompt,
      'You are an educational assessment assistant specializing in Bangladesh NCTB and modern curricula.',
    );

    const questionsList = Array.isArray(generatedQuestions) ? generatedQuestions : [];

    // Save generation audit log
    const log = await this.prisma.aiGenerationLog.create({
      data: {
        schoolId,
        type: 'QUESTION_PAPER',
        prompt,
        response: questionsList,
        tokensUsed,
        createdById: userId,
      },
    });

    // Optionally save to Question Bank
    let savedCount = 0;
    if (dto.saveToQuestionBank && questionsList.length > 0) {
      for (const q of questionsList) {
        await this.prisma.questionBank.create({
          data: {
            schoolId,
            classId: dto.classId,
            subjectId: dto.subjectId,
            chapter: dto.chapter || 'General',
            questionText: q.question || 'Question',
            type: q.type === 'MCQ' ? 'MCQ_SINGLE' : 'MCQ_SINGLE',
            options: q.options || [],
            correctAnswer: q.correctAnswer || '',
            explanation: q.explanation || null,
            marks: q.marks || 1,
            difficulty: dto.difficulty || 'MEDIUM',
          },
        });
        savedCount++;
      }
    }

    return {
      success: true,
      logId: log.id,
      tokensUsed,
      totalGenerated: questionsList.length,
      savedToQuestionBankCount: savedCount,
      questions: questionsList,
    };
  }

  /**
   * 2. AI Lesson Plan Generator
   */
  async generateLessonPlan(schoolId: string, userId: string, dto: GenerateLessonPlanDto) {
    const [cls, subject] = await Promise.all([
      this.prisma.class.findFirst({ where: { id: dto.classId, schoolId } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, schoolId } }),
    ]);

    if (!cls || !subject) {
      throw new NotFoundException('Class or Subject not found');
    }

    const prompt = `Create a structured ${dto.durationMinutes}-minute pedagogical Lesson Plan:
- Class: ${cls.name}
- Subject: ${subject.name}
- Topic: ${dto.topic}
- Language: ${dto.language === 'BN' ? 'Bengali (বাংলা)' : 'English'}
${dto.learningObjectives?.length ? `- Specific Objectives: ${dto.learningObjectives.join(', ')}` : ''}

Output format as strict JSON:
{
  "topic": "${dto.topic}",
  "durationMinutes": ${dto.durationMinutes},
  "objectives": ["Objective 1", "Objective 2", "Objective 3"],
  "sections": [
    { "timeMinutes": 5, "phase": "Hook & Warm-up", "activity": "..." },
    { "timeMinutes": 15, "phase": "Direct Instruction", "activity": "..." },
    { "timeMinutes": 15, "phase": "Interactive Practice", "activity": "..." },
    { "timeMinutes": 5, "phase": "Formative Assessment", "activity": "..." },
    { "timeMinutes": 5, "phase": "Homework & Closing", "activity": "..." }
  ],
  "teachingAids": ["...", "..."],
  "homework": "..."
}`;

    const { data: planData, tokensUsed } = await this.gemini.generateJson<any>(
      prompt,
      'You are an expert pedagogy consultant structuring lesson plans aligned with active learning principles.',
    );

    const log = await this.prisma.aiGenerationLog.create({
      data: {
        schoolId,
        type: 'LESSON_PLAN',
        prompt,
        response: planData,
        tokensUsed,
        createdById: userId,
      },
    });

    return {
      success: true,
      logId: log.id,
      tokensUsed,
      lessonPlan: planData,
    };
  }

  /**
   * 3. AI At-Risk Student Predictor
   */
  async predictAtRiskStudents(schoolId: string, dto: PredictAtRiskDto) {
    // 1. Fetch active students
    const whereStudent: any = { schoolId, status: 'ACTIVE' };
    if (dto.classId) {
      whereStudent.enrollments = { some: { classId: dto.classId } };
    }

    const students = await this.prisma.student.findMany({
      where: whereStudent,
      include: {
        enrollments: {
          include: {
            class: true,
            section: true,
          },
        },
      },
      take: 100,
    });

    const minAttendance = dto.minAttendanceThreshold ?? 75;
    const minMarks = dto.minMarksThreshold ?? 50;

    const riskAlertsCreated = [];

    for (const student of students) {
      // 2. Compute attendance rate
      const [totalAttendance, presentAttendance] = await Promise.all([
        this.prisma.studentAttendance.count({
          where: { schoolId, studentId: student.id },
        }),
        this.prisma.studentAttendance.count({
          where: { schoolId, studentId: student.id, status: 'PRESENT' },
        }),
      ]);

      const attendancePercentage =
        totalAttendance > 0 ? (presentAttendance / totalAttendance) * 100 : 85;

      // 3. Compute marks average
      const marksRecords = await this.prisma.examMark.findMany({
        where: { schoolId, studentId: student.id },
      });

      let averageMarks = 75;
      let failingSubjectCount = 0;

      if (marksRecords.length > 0) {
        const totalMarksObtained = marksRecords.reduce(
          (sum, m) => sum + Number(m.totalMarks),
          0,
        );
        averageMarks = totalMarksObtained / marksRecords.length;
        failingSubjectCount = marksRecords.filter((m) => m.isPassed === false).length;
      }

      // 4. Compute fee dues
      const unpaidInvoices = await this.prisma.feeInvoice.findMany({
        where: {
          schoolId,
          studentId: student.id,
          status: { in: ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE'] },
        },
      });

      const dueFeeAmount = unpaidInvoices.reduce(
        (sum, inv) => sum + Number(inv.dueAmount),
        0,
      );

      // 5. Evaluate Risk
      const isAttendanceRisk = attendancePercentage < minAttendance;
      const isMarksRisk = averageMarks < minMarks || failingSubjectCount > 0;
      const isFeeRisk = dueFeeAmount > 3000;

      if (isAttendanceRisk || isMarksRisk || isFeeRisk) {
        let riskScore = 0;
        const riskFactors: string[] = [];
        const recommendedActions: string[] = [];

        // Attendance factor (up to 40 pts)
        if (attendancePercentage < 60) {
          riskScore += 40;
          riskFactors.push(`Severe attendance deficit: ${attendancePercentage.toFixed(1)}%`);
          recommendedActions.push('Urgent guardian meeting & attendance counseling required');
        } else if (attendancePercentage < minAttendance) {
          riskScore += 25;
          riskFactors.push(`Attendance below requirement: ${attendancePercentage.toFixed(1)}%`);
          recommendedActions.push('Send automated attendance warning SMS to parent');
        }

        // Marks factor (up to 40 pts)
        if (failingSubjectCount > 0) {
          riskScore += 30;
          riskFactors.push(`Failing in ${failingSubjectCount} subject(s)`);
          recommendedActions.push('Enroll student in after-school remedial support classes');
        } else if (averageMarks < minMarks) {
          riskScore += 20;
          riskFactors.push(`Low academic average: ${averageMarks.toFixed(1)}%`);
          recommendedActions.push('Provide extra guided practice exercises and mentor assignment');
        }

        // Fee factor (up to 20 pts)
        if (dueFeeAmount > 0) {
          riskScore += 15;
          riskFactors.push(`Outstanding tuition fee arrears: ${dueFeeAmount.toFixed(2)} BDT`);
          recommendedActions.push('Review fee waiver eligibility or offer installment plan');
        }

        // Classify level
        let riskLevel = 'LOW';
        if (riskScore >= 70) riskLevel = 'CRITICAL';
        else if (riskScore >= 45) riskLevel = 'HIGH';
        else if (riskScore >= 25) riskLevel = 'MEDIUM';

        // Upsert risk alert
        const alert = await this.prisma.aiRiskAlert.create({
          data: {
            schoolId,
            studentId: student.id,
            academicSessionId: dto.academicSessionId || null,
            riskScore,
            riskLevel,
            attendancePercentage,
            averageMarks,
            dueFeeAmount,
            riskFactors,
            recommendedActions,
            isResolved: false,
          },
        });

        riskAlertsCreated.push({
          alertId: alert.id,
          studentId: student.id,
          studentName: `${student.firstName} ${student.lastName}`,
          admissionNo: student.admissionNo,
          riskLevel,
          riskScore,
          attendancePercentage: Number(attendancePercentage.toFixed(1)),
          averageMarks: Number(averageMarks.toFixed(1)),
          dueFeeAmount,
          riskFactors,
          recommendedActions,
        });
      }
    }

    return {
      success: true,
      scannedStudents: students.length,
      alertsGenerated: riskAlertsCreated.length,
      alerts: riskAlertsCreated,
    };
  }

  /**
   * 4. List Active Risk Alerts
   */
  async getRiskAlerts(schoolId: string, resolved = false) {
    return this.prisma.aiRiskAlert.findMany({
      where: { schoolId, isResolved: resolved },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNo: true,
            photoUrl: true,
          },
        },
      },
      orderBy: { riskScore: 'desc' },
    });
  }

  /**
   * 5. Resolve Risk Alert
   */
  async resolveRiskAlert(schoolId: string, alertId: string, dto: ResolveRiskAlertDto) {
    const alert = await this.prisma.aiRiskAlert.findFirst({
      where: { id: alertId, schoolId },
    });

    if (!alert) {
      throw new NotFoundException('Risk alert record not found');
    }

    return this.prisma.aiRiskAlert.update({
      where: { id: alertId },
      data: {
        isResolved: true,
        resolutionNotes: dto.resolutionNotes,
      },
    });
  }

  /**
   * 6. AI Report Card Remarks Generator
   */
  async generateRemarks(schoolId: string, userId: string, dto: GenerateRemarksDto) {
    const student = await this.prisma.student.findFirst({
      where: { id: dto.studentId, schoolId },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Collect student context
    const [attendancesTotal, attendancesPresent, marks] = await Promise.all([
      this.prisma.studentAttendance.count({ where: { schoolId, studentId: student.id } }),
      this.prisma.studentAttendance.count({ where: { schoolId, studentId: student.id, status: 'PRESENT' } }),
      this.prisma.examMark.findMany({
        where: { schoolId, studentId: student.id },
        include: { subject: true },
      }),
    ]);

    const attPct = attendancesTotal > 0 ? (attendancesPresent / attendancesTotal) * 100 : 90;
    const marksSummary = marks
      .map((m) => `${m.subject.name}: ${m.totalMarks} (${m.letterGrade || 'Grade'})`)
      .join(', ');

    const prompt = `Write a personalized, constructive academic report card remark for student:
- Name: ${student.firstName} ${student.lastName}
- Attendance: ${attPct.toFixed(1)}%
- Academic Marks: ${marksSummary || 'Consistent overall scores'}
- Tone: ${dto.tone || 'ENCOURAGING'}
- Language: ${dto.language === 'BN' ? 'Bengali (বাংলা)' : 'English'}

Provide a 2-3 sentence balanced teacher remark highlighting strengths and giving 1 encouraging area for growth.`;

    const res = await this.gemini.generateContent(
      prompt,
      'You are a compassionate, thoughtful head teacher writing report card remarks.',
    );

    const log = await this.prisma.aiGenerationLog.create({
      data: {
        schoolId,
        type: 'REPORT_REMARKS',
        prompt,
        response: { remark: res.text },
        tokensUsed: res.tokensUsed,
        createdById: userId,
      },
    });

    return {
      success: true,
      logId: log.id,
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      remarks: res.text,
    };
  }

  /**
   * 7. AI Parent Assistant Bot
   */
  async parentBotQuery(schoolId: string, dto: ParentBotQueryDto) {
    let studentContext = '';
    if (dto.studentId) {
      const student = await this.prisma.student.findFirst({
        where: { id: dto.studentId, schoolId },
      });

      if (student) {
        studentContext = `Student Information: ${student.firstName} ${student.lastName} (Roll/Admission: ${student.admissionNo || 'N/A'}).`;
      }
    }

    const prompt = `Answer the following school inquiry from a parent politely and informatively.
School Context: Multi-tenant Bangladeshi Modern School.
${studentContext}
Parent Query: "${dto.query}"

Respond concisely in the same language as the inquiry (Bengali if asked in Bengali, English if asked in English).`;

    const res = await this.gemini.generateContent(
      prompt,
      'You are an empathetic, helpful school parent-support AI assistant.',
    );

    return {
      success: true,
      query: dto.query,
      answer: res.text,
      tokensUsed: res.tokensUsed,
    };
  }
}

