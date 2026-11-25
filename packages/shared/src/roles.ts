/**
 * User roles. Defined as a const object instead of a TypeScript enum so the
 * same values can be reused at runtime (e.g. TypeORM enum columns) and as a
 * union type (ADR-020).
 */
export const Role = {
  Admin: 'admin',
  Instructor: 'instructor',
  Student: 'student',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const ROLES: readonly Role[] = Object.values(Role);
