import type { RequestHandler } from 'express'
import type { z } from 'zod'

export function validateBody<T>(schema: z.ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body)

    if (!result.success) {
      res.status(400).json({
        message: 'Request validation failed.',
        errors: result.error.flatten(),
      })
      return
    }

    req.body = result.data
    next()
  }
}
