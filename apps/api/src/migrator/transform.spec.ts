import type { SourceData } from './extract';
import { toGraph, toMongoDocuments } from './transform';

const at = (iso: string) => new Date(iso);
const src: SourceData = {
  users: [
    {
      id: 'i1',
      email: 'i@example.com',
      role: 'instructor',
      first_name: 'Anna',
      last_name: 'Kjær',
      phone: null,
      is_active: true,
      license_category: null,
      driving_lessons_goal: null,
      theory_lessons_goal: null,
      start_date: null,
    },
    {
      id: 's1',
      email: 's@example.com',
      role: 'student',
      first_name: 'Emma',
      last_name: 'Hansen',
      phone: null,
      is_active: true,
      license_category: 'B',
      driving_lessons_goal: 20,
      theory_lessons_goal: 29,
      start_date: '2026-10-01',
    },
  ],
  lessons: [
    {
      id: 'l1',
      type: 'theory',
      status: 'scheduled',
      starts_at: at('2030-01-07T16:00Z'),
      ends_at: at('2030-01-07T18:00Z'),
      capacity: 16,
      location: null,
      transmission: null,
      instructor_id: 'i1',
    },
  ],
  bookings: [
    {
      id: 'b1',
      lesson_id: 'l1',
      student_id: 's1',
      status: 'booked',
      booked_at: at('2030-01-01T10:00Z'),
      cancelled_at: null,
      instructor_note: null,
    },
    {
      id: 'b2',
      lesson_id: 'l1',
      student_id: 's1',
      status: 'cancelled',
      booked_at: at('2029-12-30T10:00Z'),
      cancelled_at: at('2029-12-31T10:00Z'),
      instructor_note: null,
    },
  ],
  summaries: [],
};

describe('migrator transform', () => {
  it('embeds bookings and the instructor snapshot in the lesson document', () => {
    const { lessons, users } = toMongoDocuments(src);
    expect(lessons[0]).toMatchObject({
      _id: 'l1',
      instructor: { _id: 'i1', firstName: 'Anna' },
      bookedCount: 1, // only active bookings count as taken seats
    });
    expect(lessons[0].bookings).toHaveLength(2);
    expect(users.find((u) => u._id === 's1')?.studentProfile).toMatchObject({
      drivingLessonsGoal: 20,
    });
    expect(users.find((u) => u._id === 'i1')?.studentProfile).toBeUndefined();
  });

  it('turns roles into labels and bookings into relationships', () => {
    const graph = toGraph(src);
    expect(graph.nodesByLabel.Instructor.map((n) => n.id)).toEqual(['i1']);
    expect(graph.nodesByLabel.Student.map((n) => n.id)).toEqual(['s1']);
    expect(graph.bookings[1]).toMatchObject({
      status: 'cancelled',
      cancelledAt: '2029-12-31T10:00:00.000Z',
    });
  });
});
