import type { Request, RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { db } from '../config/prisma.js';
import type { AuthenticatedUser, UserRole } from '../types/auth.js'
import { userRoles } from '../types/auth.js'

const jwtConfig = {
  issuer: process.env.JWT_ISSUER,
  audience: process.env.JWT_AUDIENCE,
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET must be configured.')
  }
  return secret
}

function isUserRole(role: string): role is UserRole {
  return userRoles.some((validRole) => validRole === role)
}

export function getUserIdFromToken(token: string): string {
  const verified = jwt.verify(token, getJwtSecret(), {
    issuer: jwtConfig.issuer || undefined,
    audience: jwtConfig.audience || undefined,
  })

  if (typeof verified === 'string' || typeof verified.sub !== 'string') {
    throw new Error('The access token is invalid.')
  }

  return verified.sub
}

function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization ?? ''
  const match = authHeader.match(/^Bearer\s+(\S+)$/i)

  if (match) {
    const token = match[1]
    if (typeof token === 'string') {
      return token
    }
  }

  const cookieToken = req.cookies && req.cookies.token
  const token = typeof cookieToken === 'string' ? cookieToken : undefined
  return token ?? null
}

export const authenticate: RequestHandler = async (req, res, next) => {
  const token = getBearerToken(req)

  if (!token) {
    res.status(401).json({ error: 'A valid bearer token is required.' })
    return
  }

  let userId: string
  try {
    userId = getUserIdFromToken(token)
  } catch {
    res.status(401).json({ error: 'The access token is invalid or expired.' })
    return
  }

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true,
      },
    })

    if (!user || !isUserRole(user.role)) {
      res.status(401).json({ error: 'The authenticated user is no longer available.' })
      return
    }

    let studentIds: string[] = [];
    if (user.role === "student") {
      const student = await db.studentAccount.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (student) studentIds = [student.id];
    } else if (user.role === "parent") {
      const parent = await db.parentAccount.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (parent) {
        const links = await db.studentParent.findMany({
          where: { parentId: parent.id },
          select: { studentId: true },
        });
        studentIds = [...new Set(links.map((link) => link.studentId))];
      }
    }

    const authUser: AuthenticatedUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName ?? null,
      role: user.role as UserRole,
      createdAt: user.createdAt instanceof Date ? user.createdAt : new Date(user.createdAt),
      studentIds,
    }

    req.authUser = authUser
    req.user = authUser
    next()
  } catch (error) {
    next(error)
  }
}

export function authorizeRoles(...roles: UserRole[]): RequestHandler {
  return (req, res, next) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication is required.' })
      return
    }

    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' })
      return
    }

    next()
  }
}

export const authorize = (...roles: UserRole[]): RequestHandler => authorizeRoles(...roles)
