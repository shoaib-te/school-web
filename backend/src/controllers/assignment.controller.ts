import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { decimalString, getTeacher } from "../utils/helpers.js";

const schema = z.object({
  classSubjectId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string(),
  dueAt: z.coerce.date(),
  maxPoints: z.coerce.number().finite().positive().max(99999999),
});

export const listAssignments = asyncHandler(
  async (req: Request, res: Response) => {
    const { classSubjectId, classId } = req.query as Record<
      string,
      string | undefined
    >;
    let allowedClassIds: string[] | undefined;
    if (req.user!.role === "student") {
      const enrollments = await db.enrollment.findMany({
        where: { student: { userId: req.user!.id }, status: "active" },
        select: { classId: true },
      });
      allowedClassIds = enrollments.map((enrollment) => enrollment.classId);
    } else if (req.user!.role === "parent") {
      const enrollments = await db.enrollment.findMany({
        where: {
          student: { parents: { some: { parent: { userId: req.user!.id } } } },
          status: "active",
        },
        select: { classId: true },
      });
      allowedClassIds = enrollments.map((enrollment) => enrollment.classId);
    } else if (req.user!.role === "teacher") {
      const teacher = await getTeacher(req);
      const classSubjects = await db.classSubject.findMany({
        where: { teacherId: teacher.id },
        select: { classId: true },
      });
      allowedClassIds = classSubjects.map((classSubject) => classSubject.classId);
    }
    const effectiveClassIds = classId && allowedClassIds
      ? allowedClassIds.filter((allowedId) => allowedId === classId)
      : allowedClassIds;

    res.json(
      await db.assignment.findMany({
        where: {
          ...(classSubjectId && { classSubjectId }),
          ...(!effectiveClassIds && classId && {
            classSubject: { classId },
          }),
          ...(effectiveClassIds && {
            classSubject: { classId: { in: effectiveClassIds } },
          }),
        },
        include: {
          classSubject: { include: { subject: true, schoolClass: true } },
        },
        orderBy: { dueAt: "desc" },
      }),
    );
  },
);

export const getAssignment = asyncHandler(
  async (req: Request, res: Response) => {
    const assignment = await db.assignment.findUniqueOrThrow({
      where: { id: req.params.id! },
      include: { classSubject: { include: { subject: true, schoolClass: true } } },
    });
    const role = req.user!.role;
    if (role === "teacher") {
      const teacher = await getTeacher(req);
      if (assignment.classSubject.teacherId !== teacher.id) throw new HttpError(403, "Not your assignment");
    } else if (role === "student" || role === "parent") {
      const enrollment = await db.enrollment.findFirst({
        where: role === "student"
          ? {
              classId: assignment.classSubject.classId,
              status: "active",
              student: { userId: req.user!.id },
            }
          : {
              classId: assignment.classSubject.classId,
              status: "active",
              student: { parents: { some: { parent: { userId: req.user!.id } } } },
            },
        select: { id: true },
      });
      if (!enrollment) throw new HttpError(403, "You do not have access to this assignment");
    }
    res.json(assignment);
  },
);

export const getAssignmentRoster = asyncHandler(
  async (req: Request, res: Response) => {
    const assignment = await db.assignment.findUniqueOrThrow({
      where: { id: req.params.id! },
      include: { classSubject: true },
    });
    if (req.user!.role === "teacher") {
      const teacher = await getTeacher(req);
      if (assignment.classSubject.teacherId !== teacher.id) throw new HttpError(403, "Not your assignment");
    } else if (req.user!.role !== "admin") {
      throw new HttpError(403, "Only teachers and administrators can view a grading roster");
    }

    const enrollments = await db.enrollment.findMany({
      where: { classId: assignment.classSubject.classId, status: "active" },
      include: {
        student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        grades: { where: { assignmentId: assignment.id } },
      },
      orderBy: { student: { user: { fullName: "asc" } } },
    });
    res.json({
      assignment: {
        id: assignment.id,
        title: assignment.title,
        maxPoints: assignment.maxPoints,
      },
      data: enrollments.map((enrollment) => ({
        id: enrollment.id,
        enrollmentId: enrollment.id,
        student: enrollment.student,
        grade: enrollment.grades[0] ?? null,
      })),
    });
  },
);
export const createAssignment = asyncHandler(
  async (req: Request, res: Response) => {
    const d = schema.parse(req.body);
    const teacher = await getTeacher(req);
    const cs = await db.classSubject.findUniqueOrThrow({
      where: { id: d.classSubjectId },
    });
    if (cs.teacherId !== teacher.id)
      throw new HttpError(403, "Not your class subject");
    res
      .status(201)
      .json(
        await db.assignment.create({
          data: {
            ...d,
            maxPoints: decimalString(d.maxPoints),
            createdByTeacherId: teacher.id,
          },
        }),
      );
  },
);

export const updateAssignment = asyncHandler(
  async (req: Request, res: Response) => {
    const teacher = await getTeacher(req);
    const existing = await db.assignment.findUniqueOrThrow({
      where: { id: req.params.id! },
    });
    if (existing.createdByTeacherId !== teacher.id)
      throw new HttpError(403, "Not your assignment");
    const { classSubjectId, ...d } = schema.partial().parse(req.body);
    const update = {
      ...(d.title !== undefined && { title: d.title }),
      ...(d.description !== undefined && { description: d.description }),
      ...(d.dueAt !== undefined && { dueAt: d.dueAt }),
      ...(d.maxPoints !== undefined && {
        maxPoints: decimalString(d.maxPoints),
      }),
    };
    res.json(
      await db.assignment.update({ where: { id: req.params.id! }, data: update }),
    );
  },
);

export const deleteAssignment = asyncHandler(
  async (req: Request, res: Response) => {
    const existing = await db.assignment.findUniqueOrThrow({
      where: { id: req.params.id! },
    });
    if (req.user!.role === "teacher") {
      const teacher = await getTeacher(req);
      if (existing.createdByTeacherId !== teacher.id)
        throw new HttpError(403, "Not your assignment");
    }
    await db.assignment.delete({ where: { id: req.params.id! } });
    res.status(204).send();
  },
);
