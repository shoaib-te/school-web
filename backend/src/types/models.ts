import type { UserRole } from "./auth.js";

export interface UserDocument {
  _id: string;
  email: string;
  fullName?: string | null;
  profileImageUrl?: string | null;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
}

export interface StudentAccountDocument {
  _id: string;
  userId: string;
  admissionNumber: string;
  dateOfBirth: Date;
}

export interface TeacherAccountDocument {
  _id: string;
  userId: string;
  employeeNumber: string;
  hireDate: Date;
}

export interface ParentAccountDocument {
  _id: string;
  userId: string;
  phone: string;
}

export interface StudentParentDocument {
  _id: string;
  studentId: string;
  parentId: string;
  relationship: string;
}
