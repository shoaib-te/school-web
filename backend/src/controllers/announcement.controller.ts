import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { paginate } from "../utils/helpers.js";

const schema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  classIds: z.array(z.string().uuid()).default([]),
});
const include = {
  classes: { include: { schoolClass: true } },
  createdBy: { select: { id: true, fullName: true, role: true } },
};

export const listAnnouncements = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip, take } = paginate(req);
    const { id, role } = req.user!;
    const classId = Array.isArray(req.query.classId) ? req.query.classId[0] : req.query.classId;
    let where: object = {};
    if (classId)
      where = { classes: { some: { classId: String(classId) } } };
    else if (role === "student" || role === "parent") {
      // own classes (or children's) + school-wide announcements (no class attached)
      const enrollments = await db.enrollment.findMany({
        where:
          role === "student"
            ? { student: { userId: id } }
            : { student: { parents: { some: { parent: { userId: id } } } } },
        select: { classId: true },
      });
      where = {
        OR: [
          { classes: { none: {} } },
          {
            classes: {
              some: { classId: { in: enrollments.map((e) => e.classId) } },
            },
          },
        ],
      };
    }
    const [data, total] = await Promise.all([
      db.announcement.findMany({
        where,
        skip,
        take,
        orderBy: { publishedAt: "desc" },
        include,
      }),
      db.announcement.count({ where }),
    ]);
    res.json({ data, meta: { page, limit, total } });
  },
);

export const getAnnouncement = asyncHandler(
  async (req: Request, res: Response) => {
    res.json(
      await db.announcement.findUniqueOrThrow({
        where: { id: req.params.id! },
        include,
      }),
    );
  },
);

export const createAnnouncement = asyncHandler(
  async (req: Request, res: Response) => {
    const d = schema.parse(req.body);
    res.status(201).json(
      await db.announcement.create({
        data: {
          title: d.title,
          body: d.body,
          createdByUserId: req.user!.id,
          classes: { create: d.classIds.map((classId) => ({ classId })) },
        },
        include,
      }),
    );
  },
);

const assertOwnerOrAdmin = async (req: Request) => {
  const a = await db.announcement.findUniqueOrThrow({
    where: { id: req.params.id! },
  });
  if (req.user!.role !== "admin" && a.createdByUserId !== req.user!.id)
    throw new HttpError(403, "Not your announcement");
};

export const updateAnnouncement = asyncHandler(
  async (req: Request, res: Response) => {
    await assertOwnerOrAdmin(req);
    const d = schema.partial().parse(req.body);
    res.json(
      await db.announcement.update({
        where: { id: req.params.id! },
        data: {
          ...(d.title !== undefined && { title: d.title }),
          ...(d.body !== undefined && { body: d.body }),
          ...(d.classIds !== undefined && {
            classes: {
              deleteMany: {},
              create: d.classIds.map((classId) => ({ classId })),
            },
          }),
        },
        include,
      }),
    );
  },
);

export const deleteAnnouncement = asyncHandler(
  async (req: Request, res: Response) => {
    await assertOwnerOrAdmin(req);
    await db.$transaction(async (tx) => {
      await tx.announcementClass.deleteMany({
        where: { announcementId: req.params.id! },
      });
      await tx.announcement.delete({ where: { id: req.params.id! } });
    });
    res.status(204).send();
  },
);
