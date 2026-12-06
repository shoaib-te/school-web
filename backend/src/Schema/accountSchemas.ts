import { z } from 'zod'

const credentials = {
  fullName: z.string().trim().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8),
}

export const createStudentSchema = z.object({
  ...credentials,
  admissionNumber: z.string().trim().min(1),
  dateOfBirth: z.string().date().transform((value) => new Date(`${value}T00:00:00.000Z`)),
  classId: z.string().uuid(),
}).strict()

export const createTeacherSchema = z.object({
  ...credentials,
  employeeNumber: z.string().trim().min(1),
  hireDate: z.string().date().transform((value) => new Date(`${value}T00:00:00.000Z`)),
}).strict()

export const createParentSchema = z.object({
  ...credentials,
  phone: z.string().trim().min(1),
}).strict()
