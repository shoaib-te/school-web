import { Request, Response } from "express";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getTeacher, utcDateOnly } from "../utils/helpers.js";
import { HttpError } from "../utils/httpError.js";

const challengeLifetimeMs = 5 * 60 * 1000;

function getRelyingParty() {
  const origins = (process.env.WEBAUTHN_ORIGIN || process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((item) => item.trim());
  
  // Extract hostname from the first origin for rpID if not explicitly provided
  const primaryUrl = new URL(origins[0]!);
  const rpID = process.env.WEBAUTHN_RP_ID || primaryUrl.hostname;
  
  return { origin: origins, rpID };
}

function requireAttendanceRole(req: Request) {
  const role = req.user!.role;
  if (role !== "student" && role !== "teacher") {
    throw new HttpError(403, "Student or teacher account required");
  }
  return role;
}

async function saveChallenge(userId: string, challenge: string, type: "registration" | "attendance") {
  await db.user.update({
    where: { id: userId },
    data: {
      webauthnChallenge: challenge,
      webauthnChallengeType: type,
      webauthnChallengeExpiresAt: new Date(Date.now() + challengeLifetimeMs),
    },
  });
}

async function consumeChallenge(userId: string, type: "registration" | "attendance") {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const now = new Date();
  
  if (
    !user.webauthnChallenge ||
    user.webauthnChallengeType !== type ||
    !user.webauthnChallengeExpiresAt ||
    user.webauthnChallengeExpiresAt <= now
  ) {
    throw new HttpError(400, "The biometric request expired. Please try again.");
  }

  // Atomically clear the challenge to prevent race conditions & replay attacks
  const consumed = await db.user.updateMany({
    where: {
      id: userId,
      webauthnChallenge: user.webauthnChallenge,
      webauthnChallengeType: type,
      webauthnChallengeExpiresAt: { gt: now },
    },
    data: {
      webauthnChallenge: null,
      webauthnChallengeType: null,
      webauthnChallengeExpiresAt: null,
    },
  });

  if (consumed.count !== 1) {
    throw new HttpError(400, "The biometric request expired. Please try again.");
  }

  return user.webauthnChallenge;
}

export const biometricStatus = asyncHandler(async (req: Request, res: Response) => {
  const role = requireAttendanceRole(req);
  const [credentialCount, account] = await Promise.all([
    db.webAuthnCredential.count({ where: { userId: req.user!.id } }),
    role === "student"
      ? db.studentAccount.findUniqueOrThrow({
          where: { userId: req.user!.id },
          select: { id: true },
        })
      : getTeacher(req),
  ]);
  const today = utcDateOnly(new Date());

  if (role === "teacher") {
    const record = await db.teacherAttendance.findUnique({
      where: { teacherId_attendanceDate: { teacherId: account.id, attendanceDate: today } },
    });
    res.json({ credentialCount, checkedInAt: record?.checkedInAt ?? null });
    return;
  }

  const enrollments = await db.enrollment.findMany({
    where: { studentId: account.id, status: "active" },
    include: {
      schoolClass: { select: { name: true, gradeLevel: true } },
      attendance: { where: { attendanceDate: today }, select: { classSubjectId: true } },
    },
  });
  const classSubjects = await db.classSubject.findMany({
    where: { classId: { in: enrollments.map(({ classId }) => classId) } },
    include: { subject: { select: { name: true } }, schoolClass: { select: { name: true, gradeLevel: true } } },
  });
  const checkedIn = new Set(enrollments.flatMap(({ attendance }) =>
    attendance.map((record: Record<string, any>) => record.classSubjectId),
  ));
  
  res.json({
    credentialCount,
    classSubjects: classSubjects.map((item) => ({
      id: item.id,
      label: `${item.schoolClass.name} · ${item.subject.name}`,
      checkedIn: checkedIn.has(item.id),
    })),
  });
});

export const registrationOptions = asyncHandler(async (req: Request, res: Response) => {
  requireAttendanceRole(req);
  const user = req.user!;
  const existing = await db.webAuthnCredential.findMany({ where: { userId: user.id } });
  const { rpID } = getRelyingParty();
  
  const options = await generateRegistrationOptions({
    rpName: process.env.WEBAUTHN_RP_NAME || "Little Oak School",
    rpID,
    userID: new TextEncoder().encode(user.id),
    userName: user.email,
    userDisplayName: user.fullName || user.email,
    attestationType: "none",
    excludeCredentials: existing.map((credential) => ({
      id: credential.credentialId,
      transports: credential.transports as AuthenticatorTransport[],
    })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "required",
    },
  });
  
  await saveChallenge(user.id, options.challenge, "registration");
  res.json(options);
});

export const verifyRegistration = asyncHandler(async (req: Request, res: Response) => {
  requireAttendanceRole(req);
  const response = z.custom<RegistrationResponseJSON>().parse(req.body.response);
  const expectedChallenge = await consumeChallenge(req.user!.id, "registration");
  const { origin, rpID } = getRelyingParty();
  
  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  });
  
  if (!verification.verified || !verification.registrationInfo) {
    throw new HttpError(400, "Could not verify biometric registration");
  }

  const credential = verification.registrationInfo.credential;
  
  await db.webAuthnCredential.create({
    data: {
      userId: req.user!.id,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString("base64url"),
      counter: credential.counter,
      transports: credential.transports ?? [],
    },
  });
  
  res.status(201).json({ message: "Biometric passkey registered successfully" });
});

export const checkInOptions = asyncHandler(async (req: Request, res: Response) => {
  requireAttendanceRole(req);
  const credentials = await db.webAuthnCredential.findMany({
    where: { userId: req.user!.id },
  });
  
  if (credentials.length === 0) {
    throw new HttpError(409, "Register a biometric passkey in Settings before checking in.");
  }
  
  const { rpID } = getRelyingParty();
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: credentials.map((credential) => ({
      id: credential.credentialId,
      transports: credential.transports as AuthenticatorTransport[],
    })),
    userVerification: "required",
  });
  
  await saveChallenge(req.user!.id, options.challenge, "attendance");
  res.json(options);
});

export const verifyCheckIn = asyncHandler(async (req: Request, res: Response) => {
  const role = requireAttendanceRole(req);
  const response = z.custom<AuthenticationResponseJSON>().parse(req.body.response);
  const expectedChallenge = await consumeChallenge(req.user!.id, "attendance");
  
  const credential = await db.webAuthnCredential.findFirst({
    where: { userId: req.user!.id, credentialId: response.id },
  });
  
  if (!credential) {
    throw new HttpError(400, "This biometric passkey is not registered to your account.");
  }

  const { origin, rpID } = getRelyingParty();
  
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: credential.credentialId,
      publicKey: Buffer.from(credential.publicKey, "base64url"),
      counter: credential.counter,
      transports: credential.transports as AuthenticatorTransport[],
    },
    requireUserVerification: true,
  });
  
  if (!verification.verified) {
    throw new HttpError(400, "Biometric verification failed");
  }

  await db.webAuthnCredential.update({
    where: { id: credential.id },
    data: { counter: verification.authenticationInfo.newCounter },
  });

  const today = utcDateOnly(new Date());
  
  if (role === "teacher") {
    const teacher = await getTeacher(req);
    const record = await db.teacherAttendance.upsert({
      where: { teacherId_attendanceDate: { teacherId: teacher.id, attendanceDate: today } },
      update: {},
      create: { teacherId: teacher.id, attendanceDate: today, checkedInAt: new Date() },
    });
    res.json({ message: "Teacher attendance recorded", checkedInAt: record.checkedInAt });
    return;
  }

  const { classSubjectId } = z.object({ classSubjectId: z.string().uuid() }).parse(req.body);
  const [student, classSubject] = await Promise.all([
    db.studentAccount.findUniqueOrThrow({
      where: { userId: req.user!.id },
      select: { id: true },
    }),
    db.classSubject.findUniqueOrThrow({
      where: { id: classSubjectId },
      select: { id: true, classId: true },
    }),
  ]);
  
  const enrollment = await db.enrollment.findFirst({
    where: { studentId: student.id, classId: classSubject.classId, status: "active" },
    select: { id: true },
  });
  
  if (!enrollment) {
    throw new HttpError(403, "You are not enrolled in this class.");
  }

  await db.attendance.upsert({
    where: {
      enrollmentId_classSubjectId_attendanceDate: {
        enrollmentId: enrollment.id,
        classSubjectId,
        attendanceDate: today,
      },
    },
    update: { status: "present", attendanceMethod: "webauthn" },
    create: {
      enrollmentId: enrollment.id,
      classSubjectId,
      attendanceDate: today,
      status: "present",
      attendanceMethod: "webauthn",
    },
  });
  
  res.json({ message: "Student attendance recorded" });
});