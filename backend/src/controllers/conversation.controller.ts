import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { paginate } from "../utils/helpers.js";

const participantFilter = (userId: string) => ({
  OR: [
    { parent: { userId } },
    { teacher: { userId } },
    { firstParticipantId: userId },
    { secondParticipantId: userId },
  ],
});

const assertParticipant = async (conversationId: string, userId: string) => {
  const c = await db.conversation.findFirst({
    where: { id: conversationId, ...participantFilter(userId) },
  });
  if (!c) throw new HttpError(404, "Conversation not found");
  return c;
};

export const listContacts = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const role = typeof req.query.role === "string" ? req.query.role : undefined;
  const where = {
    id: { not: req.user!.id },
    ...(role && { role: z.enum(["admin", "teacher", "student", "parent"]).parse(role) }),
    ...(q && {
      OR: [
        { fullName: { contains: q, mode: "insensitive" as const } },
        { email: { contains: q, mode: "insensitive" as const } },
      ],
    }),
  };
  const [data, total] = await Promise.all([
    db.user.findMany({
      where,
      skip,
      take,
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, email: true, role: true },
    }),
    db.user.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const listConversations = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const data = await db.conversation.findMany({
    where: participantFilter(userId),
    orderBy: { createdAt: "desc" },
    include: {
      parent: { include: { user: { select: { id: true, fullName: true } } } },
      teacher: { include: { user: { select: { id: true, fullName: true } } } },
      firstParticipant: { select: { id: true, fullName: true, email: true, role: true } },
      secondParticipant: { select: { id: true, fullName: true, email: true, role: true } },
      messages: { orderBy: { sentAt: "desc" }, take: 1 },
      _count: { select: { messages: { where: { readAt: null, senderUserId: { not: userId } } } } },
    },
  });
  res.json(data);
});

export const createConversation = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({
    recipientId: z.string().uuid().optional(),
    parentId: z.string().uuid().optional(),
    teacherId: z.string().uuid().optional(),
  }).parse(req.body);
  const me = req.user!;

  if (d.recipientId) {
    if (d.recipientId === me.id) {
      throw new HttpError(400, "You cannot start a conversation with yourself");
    }
    const recipient = await db.user.findUnique({
      where: { id: d.recipientId },
      select: { id: true, role: true },
    });
    if (!recipient) throw new HttpError(404, "The selected user was not found");

    if (
      (me.role === "parent" && recipient.role === "teacher") ||
      (me.role === "teacher" && recipient.role === "parent")
    ) {
      const parentUserId = me.role === "parent" ? me.id : recipient.id;
      const teacherUserId = me.role === "teacher" ? me.id : recipient.id;
      const [parent, teacher] = await Promise.all([
        db.parentAccount.findUnique({ where: { userId: parentUserId } }),
        db.teacherAccount.findUnique({ where: { userId: teacherUserId } }),
      ]);
      if (parent && teacher) {
        const existing = await db.conversation.findFirst({
          where: { parentId: parent.id, teacherId: teacher.id },
        });
        if (existing) return res.json(existing);
        res.status(201).json(
          await db.conversation.create({
            data: { parentId: parent.id, teacherId: teacher.id },
          }),
        );
        return;
      }
    }

    const firstParticipantId = me.id < recipient.id ? me.id : recipient.id;
    const secondParticipantId = me.id < recipient.id ? recipient.id : me.id;
    const id = `direct-${firstParticipantId}-${secondParticipantId}`;
    const existing = await db.conversation.findUnique({ where: { id } });
    if (existing) return res.json(existing);

    try {
      const conversation = await db.conversation.create({
        data: { id, firstParticipantId, secondParticipantId },
        include: {
          firstParticipant: { select: { id: true, fullName: true, email: true, role: true } },
          secondParticipant: { select: { id: true, fullName: true, email: true, role: true } },
        },
      });
      res.status(201).json(conversation);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        const conversation = await db.conversation.findUnique({ where: { id } });
        if (conversation) {
          res.json(conversation);
          return;
        }
      }
      throw error;
    }
    return;
  }

  let parentId = d.parentId, teacherId = d.teacherId;
  if (me.role === "parent") parentId = (await db.parentAccount.findUniqueOrThrow({ where: { userId: me.id } })).id;
  else if (me.role === "teacher") teacherId = (await db.teacherAccount.findUniqueOrThrow({ where: { userId: me.id } })).id;
  else throw new HttpError(400, "recipientId is required");
  if (!parentId || !teacherId) throw new HttpError(400, "parentId / teacherId required");

  const existing = await db.conversation.findFirst({ where: { parentId, teacherId } });
  if (existing) return res.json(existing);
  res.status(201).json(await db.conversation.create({ data: { parentId, teacherId } }));
});

export const getMessages = asyncHandler(async (req: Request, res: Response) => {
  await assertParticipant(req.params.id!, req.user!.id);
  const { page, limit, skip, take } = paginate(req);
  const [data, total] = await Promise.all([
    db.message.findMany({
      where: { conversationId: req.params.id! }, orderBy: { sentAt: "desc" }, skip, take,
      include: { sender: { select: { id: true, fullName: true, role: true } } },
    }),
    db.message.count({ where: { conversationId: req.params.id! } }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
  await assertParticipant(req.params.id!, req.user!.id);
  const { body } = z.object({ body: z.string().min(1) }).parse(req.body);
  res.status(201).json(await db.message.create({
    data: { conversationId: req.params.id!, senderUserId: req.user!.id, body },
  }));
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  await assertParticipant(req.params.id!, req.user!.id);
  const r = await db.message.updateMany({
    where: { conversationId: req.params.id!, readAt: null, senderUserId: { not: req.user!.id } },
    data: { readAt: new Date() },
  });
  res.json({ updated: r.count });
});

export const deleteConversation = asyncHandler(async (req: Request, res: Response) => {
  await db.$transaction(async (tx) => {
    await tx.message.deleteMany({ where: { conversationId: req.params.id! } });
    await tx.conversation.delete({ where: { id: req.params.id! } });
  });
  res.status(204).send();
});
