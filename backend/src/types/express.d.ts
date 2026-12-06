import type { AuthenticatedUser } from './auth.js'

declare module 'express-serve-static-core' {
  interface ParamsDictionary {
    id?: string
    studentId?: string
    teacherId?: string
    parentId?: string
    classId?: string
    subjectId?: string
    assignmentId?: string
    announcementId?: string
    conversationId?: string
    enrollmentId?: string
    feeId?: string
    paymentId?: string
    userId?: string
  }

  interface Request {
    authUser?: AuthenticatedUser
    user?: AuthenticatedUser
  }
}
