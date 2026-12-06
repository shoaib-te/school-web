import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { getTeacher, utcDateOnly } from "../utils/helpers.js";

const status = z.enum(["present", "absent", "late", "excused"]);

export const listAttendance = asyncHandler(async (req: Request, res: Response) => {
  const { classSubjectId, enrollmentId, date, from, to } = req.query as Record<string, string | undefined>;
  const attendanceDate = date
    ? { equals: utcDateOnly(new Date(date)) }
    : undefined;
  const range = (() => {
    const r: { gte?: Date; lte?: Date } = {};
    if (from) r.gte = utcDateOnly(new Date(from));
    if (to) r.lte = utcDateOnly(new Date(to));
    return Object.keys(r).length ? r : undefined;
  })();
  res.json(await db.attendance.findMany({
    where: {
      ...(classSubjectId && { classSubjectId }),
      ...(enrollmentId && { enrollmentId }),
      ...(attendanceDate && { attendanceDate }),
      ...(range && { attendanceDate: range }),
    },
    include: { enrollment: { include: { student: { include: { user: { select: { fullName: true } } } } } } },
    orderBy: { attendanceDate: "desc" },
  }));
});

/** Mark/overwrite attendance for a whole class session in one request */
export const markAttendance = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({
    classSubjectId: z.string().uuid(),
    attendanceDate: z.coerce.date(),
    records: z.array(z.object({ enrollmentId: z.string().uuid(), status })).min(1),
  }).parse(req.body);

  const teacher = await getTeacher(req);
  const cs = await db.classSubject.findUniqueOrThrow({ where: { id: d.classSubjectId } });
  if (cs.teacherId !== teacher.id) throw new HttpError(403, "Not your class subject");

  const saved = await db.$transaction(async (tx) => {
    const records = [];
    for (const r of d.records) records.push(await tx.attendance.upsert({
      where: { enrollmentId_classSubjectId_attendanceDate: { enrollmentId: r.enrollmentId, classSubjectId: d.classSubjectId, attendanceDate: d.attendanceDate } },
      update: { status: r.status, markedByTeacherId: teacher.id },
      create: { ...r, classSubjectId: d.classSubjectId,       attendanceDate: utcDateOnly(d.attendanceDate), markedByTeacherId: teacher.id },
    }));
    return records;
  });
  res.status(201).json(saved);
});

export const updateAttendance = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ status }).parse(req.body);
  const teacher = await getTeacher(req);
  res.json(await db.attendance.update({ where: { id: req.params.id! }, data: { ...d, markedByTeacherId: teacher.id } }));
});

export const deleteAttendance = asyncHandler(async (req: Request, res: Response) => {
  await db.attendance.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});
