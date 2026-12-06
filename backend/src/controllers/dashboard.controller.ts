import { Decimal } from "../utils/decimal.js";
import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getParent, getTeacher } from "../utils/helpers.js";
import { HttpError } from "../utils/httpError.js";
import { db } from "../config/prisma.js";
type AttendanceRecord = { status: string };
type DashboardStat = {
  label: string;
  value: string;
  change: string;
  icon: string;
  tone: "green" | "orange" | "blue" | "purple";
};

const attendanceRate = (records: AttendanceRecord[]) => {
  if (records.length === 0) return "—";
  const present = records.filter((record) => record.status === "present").length;
  return `${Math.round((present / records.length) * 100)}%`;
};

const metric = (
  label: string,
  value: string | number,
  change: string,
  icon: string,
  tone: "green" | "orange" | "blue" | "purple",
): DashboardStat => ({ label, value: String(value), change, icon, tone });

const getAdminDashboard = async () => {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [
    students,
    teachers,
    parents,
    classes,
    enrollments,
    attendance,
    feeAssessments,
    payments,
  ] =
    await Promise.all([
      db.user.count({ where: { role: "student" } }),
      db.user.count({ where: { role: "teacher" } }),
      db.user.count({ where: { role: "parent" } }),
      db.class.count(),
      db.enrollment.count({ where: { status: "active" } }),
      db.attendance.findMany({
        where: { attendanceDate: { gte: monthStart, lte: new Date() } },
        select: { status: true },
      }),
      db.feeAssessment.findMany({
        select: {
          amount: true,
          status: true,
          allocations: { select: { allocatedAmount: true } },
        },
      }),
      db.payment.findMany({ select: { amount: true } }),
    ]);

  const activeFees = feeAssessments.filter(
    (assessment) => assessment.status !== "waived",
  );
  const totalFees = activeFees.reduce<Decimal>(
    (total: Decimal, assessment: Record<string, any>) => total.plus(assessment.amount),
    new Decimal(0),
  );
  const paymentsReceived = payments.reduce<Decimal>(
    (total: Decimal, payment: Record<string, any>) => total.plus(payment.amount),
    new Decimal(0),
  );
  const outstandingFees = activeFees.reduce<Decimal>((total: Decimal, assessment: Record<string, any>) => {
    const allocated = (assessment.allocations as Array<Record<string, any>>).reduce(
      (sum: Decimal, allocation: Record<string, any>) => sum.plus(allocation.allocatedAmount),
      new Decimal(0),
    );
    const balance = new Decimal(assessment.amount).minus(allocated);
    return balance.gt(0) ? total.plus(balance) : total;
  }, new Decimal(0));
  const formatCurrency = (amount: Decimal) => `PKR ${amount.toFixed(2)}`;

  return [
    metric("Students", students, "Registered student accounts", "school", "green"),
    metric("Teachers", teachers, "Registered teacher accounts", "co_present", "blue"),
    metric("Parents", parents, "Registered parent accounts", "family_restroom", "orange"),
    metric("Classes", classes, `${enrollments} active enrollments`, "meeting_room", "purple"),
    metric("Attendance", attendanceRate(attendance as AttendanceRecord[]), "This month", "fact_check", "orange"),
    metric("Fees assessed", formatCurrency(totalFees), "Excludes waived assessments", "request_quote", "green"),
    metric("Payments received", formatCurrency(paymentsReceived), "Recorded payments", "payments", "blue"),
    metric("Fees outstanding", formatCurrency(outstandingFees), "Unpaid, non-waived assessments", "pending_actions", "orange"),
  ];
};

const getTeacherDashboard = async (req: Request) => {
  const teacher = await getTeacher(req);
  const classSubjects = await db.classSubject.findMany({
    where: { teacherId: teacher.id },
    select: { classId: true },
  });
  const classIds = [...new Set(classSubjects.map(({ classId }) => classId))];

  const [enrollments, assignments, attendance] = await Promise.all([
    classIds.length
      ? db.enrollment.findMany({
          where: { classId: { in: classIds }, status: "active" },
          select: { studentId: true },
        })
      : Promise.resolve([]),
    db.assignment.count({
      where: { classSubject: { teacherId: teacher.id } },
    }),
    db.attendance.findMany({
      where: { markedByTeacherId: teacher.id },
      select: { status: true },
    }),
  ]);

  return [
    metric("Classes", classIds.length, "Classes you teach", "meeting_room", "green"),
    metric(
      "Students",
      new Set(enrollments.map(({ studentId }) => studentId)).size,
      "Across your active classes",
      "school",
      "blue",
    ),
    metric("Assignments", assignments, "Created for your classes", "description", "purple"),
    metric("Attendance", attendanceRate(attendance as AttendanceRecord[]), "From records you marked", "fact_check", "orange"),
  ];
};

const getStudentDashboard = async (req: Request) => {
  const student = await db.studentAccount.findUnique({
    where: { userId: req.user!.id },
    select: { id: true },
  });
  if (!student) throw new HttpError(403, "Student account required");

  const enrollments = await db.enrollment.findMany({
    where: { studentId: student.id, status: "active" },
    select: { id: true, classId: true },
  });
  const enrollmentIds = enrollments.map(({ id }) => id);
  const classIds = [...new Set(enrollments.map(({ classId }) => classId))];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [assignments, attendance, grades] = await Promise.all([
    classIds.length
      ? db.assignment.count({
          where: {
            classSubject: { classId: { in: classIds } },
            dueAt: { gte: today },
          },
        })
      : Promise.resolve(0),
    enrollmentIds.length
      ? db.attendance.findMany({
          where: { enrollmentId: { in: enrollmentIds } },
          select: { status: true },
        })
      : Promise.resolve([]),
    enrollmentIds.length
      ? db.grade.findMany({
          where: { enrollmentId: { in: enrollmentIds } },
          select: {
            pointsEarned: true,
            assignment: { select: { maxPoints: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const earned = grades.reduce(
    (total, grade) => total + Number(grade.pointsEarned),
    0,
  );
  const possible = grades.reduce(
    (total, grade) => total + Number(grade.assignment.maxPoints),
    0,
  );

  return [
    metric("Classes", classIds.length, "Active enrollments", "meeting_room", "green"),
    metric("Assignments", assignments, "Upcoming", "description", "blue"),
    metric("Attendance", attendanceRate(attendance as AttendanceRecord[]), "From recorded attendance", "fact_check", "orange"),
    metric(
      "Grade average",
      possible > 0 ? `${Math.round((earned / possible) * 100)}%` : "—",
      "Based on graded work",
      "grade",
      "purple",
    ),
  ];
};

const getParentDashboard = async (req: Request) => {
  const parent = await getParent(req);
  const links = await db.studentParent.findMany({
    where: { parentId: parent.id },
    select: { studentId: true },
  });
  const studentIds = [...new Set(links.map(({ studentId }) => studentId))];
  const enrollments = studentIds.length
    ? await db.enrollment.findMany({
        where: { studentId: { in: studentIds }, status: "active" },
        select: { id: true, classId: true },
      })
    : [];
  const enrollmentIds = enrollments.map(({ id }) => id);
  const classIds = [...new Set(enrollments.map(({ classId }) => classId))];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [assignments, attendance] = await Promise.all([
    classIds.length
      ? db.assignment.count({
          where: {
            classSubject: { classId: { in: classIds } },
            dueAt: { gte: today },
          },
        })
      : Promise.resolve(0),
    enrollmentIds.length
      ? db.attendance.findMany({
          where: { enrollmentId: { in: enrollmentIds } },
          select: { status: true },
        })
      : Promise.resolve([]),
  ]);

  return [
    metric("Children", studentIds.length, "Linked student accounts", "family_restroom", "green"),
    metric("Classes", classIds.length, "Across your children", "meeting_room", "blue"),
    metric("Assignments", assignments, "Upcoming", "description", "purple"),
    metric("Attendance", attendanceRate(attendance as AttendanceRecord[]), "From recorded attendance", "fact_check", "orange"),
  ];
};

export const getDashboard = asyncHandler(async (req: Request, res: Response) => {
  let stats: DashboardStat[];
  switch (req.user!.role) {
    case "admin":
      stats = await getAdminDashboard();
      break;
    case "teacher":
      stats = await getTeacherDashboard(req);
      break;
    case "student":
      stats = await getStudentDashboard(req);
      break;
    case "parent":
      stats = await getParentDashboard(req);
      break;
    default:
      throw new HttpError(403, "Unsupported role");
  }
  res.json({ stats });
});
