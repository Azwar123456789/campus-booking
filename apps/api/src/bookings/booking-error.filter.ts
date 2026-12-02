import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { BookingError, BookingErrorCode } from './booking-errors';

const STATUS_BY_CODE: Partial<Record<BookingErrorCode, HttpStatus>> = {
  [BookingErrorCode.StudentNotFound]: HttpStatus.NOT_FOUND,
  [BookingErrorCode.LessonNotFound]: HttpStatus.NOT_FOUND,
  [BookingErrorCode.BookingNotFound]: HttpStatus.NOT_FOUND,
  [BookingErrorCode.NotAStudent]: HttpStatus.FORBIDDEN,
};

/**
 * Turns booking-rule violations into HTTP responses. Everything not listed is 409 Conflict:
 * the request is valid, but it conflicts with the current state (full, overlap, too late).
 * The machine-readable `error` code lets the web and mobile apps show their own text.
 */
@Catch(BookingError)
export class BookingErrorFilter implements ExceptionFilter {
  catch(exception: BookingError, host: ArgumentsHost): void {
    const status = STATUS_BY_CODE[exception.code] ?? HttpStatus.CONFLICT;
    host.switchToHttp().getResponse<Response>().status(status).json({
      statusCode: status,
      error: exception.code,
      message: exception.message,
    });
  }
}
