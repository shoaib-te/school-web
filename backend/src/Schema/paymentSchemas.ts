import { z } from 'zod'

export const createPaymentOrderSchema = z.object({
  studentId: z.string().uuid(),
  amountPaise: z.number().int().positive().max(100_000_000),
}).strict()

export const verifyPaymentSchema = z.object({
  studentId: z.string().uuid(),
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
}).strict()
