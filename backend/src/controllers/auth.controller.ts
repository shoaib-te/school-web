import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { createHash, randomBytes } from "node:crypto";
import { db } from "../config/prisma.js";
import { userRoles } from "../types/auth.js";
import type { UserRole } from "../types/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { utcDateOnly, userSafeResponse } from "../utils/helpers.js";

const sign = (id: string, role: UserRole, studentIds: string[] = []) => {
  const expiresIn = process.env.JWT_EXPIRES_IN || "1d";
  const claims =
    role === "student"
      ? { studentId: studentIds[0] }
      : role === "parent"
        ? { studentIds }
        : {};
  return jwt.sign({ sub: id, role, ...claims }, process.env.JWT_SECRET!, {
    expiresIn: expiresIn as NonNullable<SignOptions["expiresIn"]>,
  });
};

const signInToken = async (user: { id: string; role: UserRole }): Promise<string> => {
  if (user.role === "student") {
    const account = await db.studentAccount.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    return sign(user.id, user.role, account ? [account.id] : []);
  }
  if (user.role === "parent") {
    const account = await db.parentAccount.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!account) return sign(user.id, user.role);
    const links = await db.studentParent.findMany({
      where: { parentId: account.id },
      select: { studentId: true },
    });
    return sign(user.id, user.role, [...new Set(links.map((link) => link.studentId))]);
  }
  return sign(user.id, user.role);
};

const accountSafe = <T extends { id: string }>(account: T | null) => account;

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = z
    .object({ email: z.string().email(), password: z.string() })
    .parse(req.body);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "Invalid credentials");
  }
  res.json({
    token: await signInToken(user),
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName ?? null,
      profileImageUrl: user.profileImageUrl ?? null,
      role: user.role,
    },
  });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const clientUrl = process.env.CLIENT_URL;
  if (!apiKey || !from || !clientUrl) {
    throw new HttpError(
      503,
      "Password reset email is not configured. Contact the school administrator.",
    );
  }

  let resetUrl: URL;
  try {
    resetUrl = new URL("/reset-password", clientUrl);
    if (resetUrl.protocol !== "https:" && resetUrl.protocol !== "http:") {
      throw new Error("Unsupported reset URL protocol");
    }
  } catch {
    throw new HttpError(
      503,
      "Password reset email is not configured. Contact the school administrator.",
    );
  }

  const response = {
    message: "If an account exists for that email, a password reset link will be sent.",
  };
  const account = await db.user.findUnique({ where: { email } });
  if (!account) {
    res.json(response);
    return;
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await db.user.update({
    where: { id: account.id },
    data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt },
  });
  resetUrl.searchParams.set("token", token);

  try {
    const delivery = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [account.email],
        subject: "Reset your Little Oak School password",
        text: `Use this link within 30 minutes to reset your password: ${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>Use this link within 30 minutes to reset your password:</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      }),
    });
    if (!delivery.ok) {
      throw new Error(`Resend rejected password reset email (${delivery.status})`);
    }
  } catch (error) {
    await db.user.update({
      where: { id: account.id },
      data: { passwordResetTokenHash: null, passwordResetExpiresAt: null },
    });
    console.error(
      "Resend password reset email delivery failed",
      error instanceof Error ? error.message : "Unknown email delivery error",
    );
    throw new HttpError(503, "Unable to send the reset email. Please try again later.");
  }
  res.json(response);
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = z
    .object({
      token: z.string().min(32).max(128),
      newPassword: z.string().min(8),
    })
    .parse(req.body);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const result = await db.user.updateMany({
    where: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { gt: new Date() },
    },
    data: { passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null },
  });
  if (result.count !== 1) {
    throw new HttpError(400, "This password reset link is invalid or has expired.");
  }
  res.json({ message: "Password reset successfully. You can now sign in." });
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().optional(),
  role: z.enum(userRoles),
  admissionNumber: z.string().optional(),
  dateOfBirth: z.coerce.date().optional(),
  employeeNumber: z.string().optional(),
  hireDate: z.coerce.date().optional(),
  phone: z.string().optional(),
});

/** Admin creates a user together with the matching role account. */
export const register = asyncHandler(async (req: Request, res: Response) => {
  const data = registerSchema.parse(req.body);
  if (data.role === "student" && (!data.admissionNumber || !data.dateOfBirth)) {
    throw new HttpError(400, "admissionNumber and dateOfBirth required");
  }
  if (data.role === "teacher" && (!data.employeeNumber || !data.hireDate)) {
    throw new HttpError(400, "employeeNumber and hireDate required");
  }
  if (data.role === "parent" && !data.phone) {
    throw new HttpError(400, "phone required");
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const { user, student, teacher, parent } = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        fullName: data.fullName ?? null,
        passwordHash,
        role: data.role,
      },
    });
    const student = data.role === "student"
      ? await tx.studentAccount.create({
          data: {
            userId: user.id,
            admissionNumber: data.admissionNumber!,
            dateOfBirth: utcDateOnly(data.dateOfBirth!),
          },
        })
      : null;
    const teacher = data.role === "teacher"
      ? await tx.teacherAccount.create({
          data: {
            userId: user.id,
            employeeNumber: data.employeeNumber!,
            hireDate: utcDateOnly(data.hireDate!),
          },
        })
      : null;
    const parent = data.role === "parent"
      ? await tx.parentAccount.create({ data: { userId: user.id, phone: data.phone! } })
      : null;
    return { user, student, teacher, parent };
  });

  res.status(201).json({
    ...userSafeResponse(user),
    studentAccount: accountSafe(student),
    teacherAccount: accountSafe(teacher),
    parentAccount: accountSafe(parent),
  });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await db.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw new HttpError(404, "Record not found");
  const [student, teacher, parent] = await Promise.all([
    db.studentAccount.findUnique({ where: { userId: user.id } }),
    db.teacherAccount.findUnique({ where: { userId: user.id } }),
    db.parentAccount.findUnique({ where: { userId: user.id } }),
  ]);
  res.json({
    ...userSafeResponse(user),
    studentAccount: accountSafe(student),
    teacherAccount: accountSafe(teacher),
    parentAccount: accountSafe(parent),
  });
});

export const updateProfileImage = asyncHandler(async (req: Request, res: Response) => {
  const { profileImageUrl } = z
    .object({ profileImageUrl: z.string().url().nullable() })
    .parse(req.body);
  const user = req.user!;
  if (user.role !== "student" && user.role !== "teacher") {
    throw new HttpError(403, "Profile photos are available only for students and teachers");
  }
  if (profileImageUrl !== null) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    if (!cloudName) {
      throw new HttpError(503, "Cloudinary profile image storage is not configured");
    }
    let imageUrl: URL;
    try {
      imageUrl = new URL(profileImageUrl);
    } catch {
      throw new HttpError(400, "A valid Cloudinary image URL is required");
    }
    if (
      imageUrl.protocol !== "https:" ||
      imageUrl.hostname !== "res.cloudinary.com" ||
      imageUrl.port ||
      imageUrl.username ||
      imageUrl.password ||
      !imageUrl.pathname.startsWith(`/${cloudName}/image/upload/`)
    ) {
      throw new HttpError(
        400,
        "The profile image must be hosted in this school's Cloudinary account",
      );
    }
  }

  const updatedUser = await db.user.update({
    where: { id: user.id },
    data: { profileImageUrl },
  });
  res.json(userSafeResponse(updatedUser));
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = z
    .object({ currentPassword: z.string(), newPassword: z.string().min(8) })
    .parse(req.body);
  const user = await db.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw new HttpError(404, "Record not found");
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(400, "Current password incorrect");
  }
  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(newPassword, 10),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    },
  });
  res.json({ message: "Password updated" });
});
