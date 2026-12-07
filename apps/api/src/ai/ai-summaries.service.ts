import { Role } from '@campus-booking/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BookingError, BookingErrorCode } from '../bookings/booking-errors';
import { ProgressService } from '../students/progress.service';
import { AiStudentSummary } from './entities/ai-student-summary.entity';
import {
  AI_PROVIDER,
  type AiProvider,
  AiProviderError,
} from './providers/ai-provider';
import {
  buildStudentSummaryPrompt,
  LessonFact,
} from './student-summary.prompt';

const MAX_LESSONS_IN_PROMPT = 15;
const MAX_SUMMARY_LENGTH = 4000;

export interface AiSummaryView {
  id: string;
  studentId: string;
  summary: string;
  provider: string;
  model: string;
  sourceLessonCount: number;
  createdAt: string;
}

/**
 * AI summaries of a student's progress (ADR-030), following "AI + Databases" (Introduction s. 28):
 * 1 query data → 2 send to the AI → 3 generate → 4 persist the result → 5 use it like any other data.
 *
 * The AI call is NOT inside a database transaction (Transactions: "avoid external calls inside
 * transactions"): a slow model would otherwise hold locks and a connection for many seconds.
 * Reading and the final INSERT are each one statement, so no transaction is needed.
 */
@Injectable()
export class AiSummariesService {
  private readonly logger = new Logger(AiSummariesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly progress: ProgressService,
    @Inject(AI_PROVIDER) private readonly provider: AiProvider | null,
  ) {}

  async generate(user: AuthUser, studentId: string): Promise<AiSummaryView> {
    if (!this.provider) {
      throw new BookingError(
        BookingErrorCode.AiDisabled,
        'AI summaries are disabled on this server',
      );
    }
    // 1. Query data (the progress service also checks that the student exists).
    const progress = await this.progress.forStudent(user, studentId);
    const rows: {
      starts_at: Date;
      type: 'driving' | 'theory';
      status: 'completed' | 'no_show';
      instructor_note: string | null;
    }[] = await this.dataSource.query(
      `SELECT l.starts_at, l.type, b.status, b.instructor_note
         FROM bookings b JOIN lessons l ON l.id = b.lesson_id
        WHERE b.student_id = $1 AND b.status IN ('completed', 'no_show')
        ORDER BY l.starts_at DESC
        LIMIT ${MAX_LESSONS_IN_PROMPT}`,
      [studentId],
    );
    if (rows.length === 0) {
      throw new BookingError(
        BookingErrorCode.NothingToSummarize,
        'The student has no completed lessons yet',
      );
    }
    const lessons: LessonFact[] = rows.map((r) => ({
      date: r.starts_at.toISOString().slice(0, 10),
      type: r.type,
      status: r.status,
      note: r.instructor_note,
    }));

    // 2–3. Send to the AI, outside any transaction.
    let text: string;
    try {
      text = await this.provider.generate(
        buildStudentSummaryPrompt(
          {
            drivingCompleted: progress.driving.completed,
            drivingGoal: progress.driving.goal,
            theoryCompleted: progress.theory.completed,
            theoryGoal: progress.theory.goal,
            noShows: progress.noShows,
          },
          lessons,
        ),
      );
    } catch (error) {
      if (error instanceof AiProviderError) {
        this.logger.warn(error.message);
        throw new BookingError(
          BookingErrorCode.AiUnavailable,
          'The AI service is not available right now',
        );
      }
      throw error;
    }
    const summary = text.trim().slice(0, MAX_SUMMARY_LENGTH);
    if (summary.length === 0) {
      throw new BookingError(
        BookingErrorCode.AiUnavailable,
        'The AI service returned an empty answer',
      );
    }

    // 4. Persist: the result becomes part of the domain model, with where it came from.
    const saved = await this.dataSource.getRepository(AiStudentSummary).save({
      studentId,
      requestedBy: user.id,
      provider: this.provider.name,
      model: this.provider.model,
      summary,
      sourceLessonCount: lessons.length,
    });
    return toView(saved);
  }

  /** 5. Use it like any other data: newest first, history kept. */
  async list(
    user: AuthUser,
    studentId: string,
    limit = 5,
  ): Promise<AiSummaryView[]> {
    if (user.role === Role.Student && user.id !== studentId) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    const rows = await this.dataSource.getRepository(AiStudentSummary).find({
      where: { studentId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return rows.map(toView);
  }
}

function toView(row: AiStudentSummary): AiSummaryView {
  return {
    id: row.id,
    studentId: row.studentId,
    summary: row.summary,
    provider: row.provider,
    model: row.model,
    sourceLessonCount: row.sourceLessonCount,
    createdAt: row.createdAt.toISOString(),
  };
}
