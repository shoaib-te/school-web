import type { PageId } from '../types/school'

export const pageDescriptions: Record<PageId, string> = {
  overview: '',
  students: 'Student profiles, class placements, and recent progress.',
  staff: 'Little Oak faculty, school teams, and staff directory.',
  classes: 'Classrooms, subjects, and learning activities.',
  attendance: 'A clear view of attendance and today’s class register.',
  assignments: 'Teachers can publish classwork and enter scores; students and parents can review due dates and feedback.',
  grades: 'Review assignment scores, teacher feedback, and learning progress across the school term.',
  papers: 'Record exam papers and review marks, totals, and student results.',
  schedule: 'Classes, activities, and what’s coming up next.',
  messages: 'Keep in touch with the people in your school community.',
  announcements: 'School news and updates for your community.',
  fees: 'View school fees, invoices, and payment status.',
  manage: 'Create, view, update, and delete records managed by the backend.',
  email: 'Send a school email to selected user roles.',
  settings: 'Manage school information and your workspace preferences.',
}
