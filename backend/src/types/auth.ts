export const userRoles = ['student', 'teacher', 'parent', 'admin'] as const

export type UserRole = (typeof userRoles)[number]

export interface AuthenticatedUser {
  id: string
  email: string
  fullName: string | null
  role: UserRole
  createdAt: Date
  studentIds: string[]
}
