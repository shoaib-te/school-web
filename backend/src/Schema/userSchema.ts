import { z } from 'zod'

const userRoles = ['admin', 'student', 'teacher', 'parent'] as const

const credentials = {
  email: z.string().email({ message: 'Invalid email address' }),
  password: z.string().min(8, { message: 'Password must be at least 8 characters long' }),
}

export const loginSchema = z.object({
  email: credentials.email,
  password: z.string().min(1),
}).strict()

const baseUserFields = {
  ...credentials,
  fullName: z.string().trim().min(1).max(120),
  id: z.string().uuid().optional(),
}

export const userSchema = z.discriminatedUnion('role', [
  z.object({
    ...baseUserFields,
    role: z.literal('admin'),
  }).strict(),
  z.object({
    ...baseUserFields,
    role: z.literal('student'),
    studentAccount: z.object({
      admissionNumber: z.string().trim().min(1),
      dateOfBirth: z.string().date().transform((value) => new Date(`${value}T00:00:00.000Z`)),
    }).strict(),
  }).strict(),
  z.object({
    ...baseUserFields,
    role: z.literal('teacher'),
    teacherAccount: z.object({
      employeeNumber: z.string().trim().min(1),
      hireDate: z.string().date().transform((value) => new Date(`${value}T00:00:00.000Z`)),
    }).strict(),
  }).strict(),
  z.object({
    ...baseUserFields,
    role: z.literal('parent'),
    parentAccount: z.object({
      phone: z.string().trim().min(1),
    }).strict(),
  }).strict(),
])

export const userUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  email: credentials.email.optional(),
  password: credentials.password.optional(),
  role: z.enum(userRoles).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one field must be provided.',
})

export const resetPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: credentials.password,
}).strict()

export type User = z.infer<typeof userSchema>
export type LoginInput = z.infer<typeof loginSchema>
