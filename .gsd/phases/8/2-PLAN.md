# Phase 8.2 Plan: Question Bank, CBT Online Exam & Auto-Grading Engine

## Goal

Implement question bank repository, online CBT exam generator with question shuffling, timed test session, and auto-grading with negative marking.

## Tasks

1. Add Prisma Models:
   - `QuestionBank`: Question text, options JSON, correct answers, question type (`MCQ_SINGLE`, `MCQ_MULTIPLE`, `TRUE_FALSE`), difficulty, marks, explanation.
   - `OnlineExam`: Exam configuration (duration minutes, total marks, pass marks, negativeMarkPerWrong, isShuffled, startTime, endTime).
   - `OnlineExamQuestion`: Mapping questions to online exam with custom order.
   - `OnlineExamAttempt`: Student attempt session (startedAt, submittedAt, score, totalQuestions, correctCount, wrongCount, status: `IN_PROGRESS | COMPLETED | EXPIRED`, answers JSON).
2. CBT Online Exam Engine:
   - Shuffles questions per student attempt.
   - Real-time timer calculation and auto-submit.
   - Auto-grading engine computing correct answers and deducting negative marks.
