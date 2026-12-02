/**
 * Provisional booking rules read from the environment (ADR-018).
 * Injected as a plain object so the service can be tested without ConfigModule.
 */
export const BOOKING_RULES = Symbol('BOOKING_RULES');

export interface BookingRules {
  /** A booking can only be cancelled until this many hours before the lesson starts. */
  cancellationHours: number;
  /** Max active, future driving lessons per student. */
  maxActiveDriving: number;
}
