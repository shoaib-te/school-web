import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { z } from 'zod'
import { db } from '../config/prisma.js';
import { getUserIdFromToken } from '../middleware/auth.middleware.js'
import { userRoles, type AuthenticatedUser, type UserRole } from '../types/auth.js'

const conversationIdSchema = z.string().min(1).max(256)
const joinSchema = z.object({ conversationId: conversationIdSchema }).strict()
const messageSchema = z.object({
  conversationId: conversationIdSchema,
  body: z.string().trim().min(1).max(5000),
}).strict()

function getCookieToken(cookieHeader: string | undefined): string | null {
  const token = cookieHeader
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith('token='))
    ?.slice('token='.length)
  return token ? decodeURIComponent(token) : null
}

async function getSocketUser(token: string): Promise<AuthenticatedUser> {
  const userId = getUserIdFromToken(token)
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, fullName: true, role: true, createdAt: true },
  })
  if (!user || !userRoles.some((role) => role === user.role)) {
    throw new Error('The authenticated user is no longer available.')
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName ?? null,
    role: user.role as UserRole,
    createdAt: user.createdAt instanceof Date ? user.createdAt : new Date(user.createdAt),
  } as AuthenticatedUser
}

async function canAccessConversation(user: AuthenticatedUser, conversationId: string) {
  if (user.role === 'admin') return true

  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    select: {
      parent: { select: { userId: true } },
      teacher: { select: { userId: true } },
      firstParticipantId: true,
      secondParticipantId: true,
    },
  })

  return conversation?.parent?.userId === user.id ||
    conversation?.teacher?.userId === user.id ||
    conversation?.firstParticipantId === user.id ||
    conversation?.secondParticipantId === user.id
}

export function createSocketServer(server: HttpServer): Server {
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      credentials: true,
    },
  })

  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth.token
      const authorization = socket.handshake.headers.authorization
      const bearerToken = typeof authorization === 'string'
        ? authorization.match(/^Bearer\s+(\S+)$/i)?.[1]
        : undefined
      const token = typeof authToken === 'string'
        ? authToken
        : bearerToken ?? getCookieToken(socket.handshake.headers.cookie)

      if (!token) throw new Error('Authentication is required.')
      socket.data.authUser = await getSocketUser(token)
      next()
    } catch {
      next(new Error('Socket authentication failed.'))
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.authUser as AuthenticatedUser

    socket.on('conversation:join', async (input: unknown) => {
      const parsed = joinSchema.safeParse(input)
      if (!parsed.success) {
        socket.emit('chat:error', { message: 'Invalid conversation id.' })
        return
      }

      try {
        const { conversationId } = parsed.data
        if (!await canAccessConversation(user, conversationId)) {
          socket.emit('chat:error', { message: 'You cannot access this conversation.' })
          return
        }

        const room = `conversation:${conversationId}`
        await socket.join(room)
        const messages = await db.message.findMany({
          where: { conversationId },
          orderBy: { sentAt: 'desc' },
          take: 100,
          include: {
            sender: { select: { id: true, email: true, role: true } },
          },
        })
        socket.emit('conversation:history', { conversationId, messages: messages.reverse() })
      } catch {
        socket.emit('chat:error', { message: 'Unable to load conversation messages.' })
      }
    })

    socket.on('conversation:leave', (input: unknown) => {
      const parsed = joinSchema.safeParse(input)
      if (parsed.success) {
        void socket.leave(`conversation:${parsed.data.conversationId}`)
      }
    })

    socket.on('message:send', async (input: unknown) => {
      const parsed = messageSchema.safeParse(input)
      if (!parsed.success) {
        socket.emit('chat:error', { message: 'Invalid message.' })
        return
      }

      try {
        const { conversationId, body } = parsed.data
        if (!await canAccessConversation(user, conversationId)) {
          socket.emit('chat:error', { message: 'You cannot send messages to this conversation.' })
          return
        }
        if (!socket.rooms.has(`conversation:${conversationId}`)) {
          socket.emit('chat:error', { message: 'Join the conversation before sending messages.' })
          return
        }

        const message = await db.message.create({
          data: {
            conversationId,
            senderUserId: user.id,
            body,
          },
          include: {
            sender: { select: { id: true, email: true, role: true } },
          },
        })
        io.to(`conversation:${conversationId}`).emit('message:new', message)
      } catch {
        socket.emit('chat:error', { message: 'Unable to send message.' })
      }
    })
  })

  return io
}
