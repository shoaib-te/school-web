import { Decimal } from "./decimal.js";
import { Request } from "express";
import { db } from "../config/prisma.js";
import { HttpError } from "./httpError.js";

export const paginate = (req: Request) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit, take: limit };
};

export const userSafe = {
  id: true,
  email: true,
  fullName: true,
  profileImageUrl: true,
  role: true,
  createdAt: true,
} as const;

export const userSafeResponse = (user: {
  id: string;
  email: string;
  fullName: string | null;
  profileImageUrl: string | null;
  role: string;
  createdAt: Date;
}) => ({
  id: user.id,
  email: user.email,
  fullName: user.fullName ?? null,
  profileImageUrl: user.profileImageUrl ?? null,
  role: user.role,
  createdAt: user.createdAt,
});

type WithoutUndefined<T> = {
  [K in keyof T]-?: Exclude<T[K], undefined>;
};

export const stripUndefined = <T extends Record<string, unknown>>(
  value: T,
): WithoutUndefined<T> =>
  Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as WithoutUndefined<T>;

export const decimalString = (value: number): string =>
  new Decimal(value).toFixed(2);

export const utcDateOnly = (value: Date): Date =>
  new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));

export const getTeacher = async (req: Request) => {
  const t = await db.teacherAccount.findUnique({
    where: { userId: req.user!.id },
  });
  if (!t) throw new HttpError(403, "Teacher account required");
  return t;
};

export const getParent = async (req: Request) => {
  const p = await db.parentAccount.findUnique({
    where: { userId: req.user!.id },
  });
  if (!p) throw new HttpError(403, "Parent account required");
  return p;
};

/** admin/teacher: always; student: self; parent: linked children */
export const assertStudentAccess = async (req: Request, studentId: string) => {
  const { id, role } = req.user!;
  if (role === "admin" || role === "teacher") return;
  if (role === "student") {
    const s = await db.studentAccount.findUnique({
      where: { id: studentId },
    });
    if (s?.userId === id) return;
  }
  if (role === "parent") {
    const link = await db.studentParent.findFirst({
      where: { studentId, parent: { userId: id } },
    });
    if (link) return;
  }
  throw new HttpError(403, "Forbidden");
};
