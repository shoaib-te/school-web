import { db } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

export const deleteUserAccount = async (userId: string) => {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      studentAccount: true,
      teacherAccount: true,
      parentAccount: true,
    },
  });
  if (!user) throw new HttpError(404, "User not found");

  const [adminPaperCount, adminPaperMarkCount] = await Promise.all([
    db.paper.count({ where: { createdByAdminUserId: userId } }),
    db.paperMark.count({ where: { markedByAdminUserId: userId } }),
  ]);
  if (adminPaperCount || adminPaperMarkCount) {
    throw new HttpError(
      409,
      "Cannot delete this account while it is recorded as the creator or marker of paper records.",
    );
  }

  const [messageCount, announcementCount, directConversationCount, payoutCount] = await Promise.all([
    db.message.count({ where: { senderUserId: userId } }),
    db.announcement.count({ where: { createdByUserId: userId } }),
    db.conversation.count({
      where: { OR: [{ firstParticipantId: userId }, { secondParticipantId: userId }] },
    }),
    db.staffPayout.count({
      where: { OR: [{ recipientUserId: userId }, { createdByUserId: userId }] },
    }),
  ]);
  if (messageCount || announcementCount || directConversationCount || payoutCount) {
    throw new HttpError(
      409,
      "Cannot delete this user while messages, conversations, announcements, or payout records refer to them. Preserve or reconcile that history first.",
    );
  }

  const student = user.studentAccount;
  const teacher = user.teacherAccount;
  const parent = user.parentAccount;

  if (student) {
    const [paymentCount, allocationCount] = await Promise.all([
      db.payment.count({ where: { studentId: student.id } }),
      db.paymentAllocation.count({
        where: { feeAssessment: { studentId: student.id } },
      }),
    ]);
    if (paymentCount || allocationCount) {
      throw new HttpError(
        409,
        "Cannot delete this student because payment history exists. Preserve or reconcile the financial records first.",
      );
    }
  }

  if (teacher) {
    const [classSubjectCount, attendanceCount, assignmentCount, gradeCount, paperCount, paperMarkCount, conversationCount] =
      await Promise.all([
        db.classSubject.count({ where: { teacherId: teacher.id } }),
        db.attendance.count({ where: { markedByTeacherId: teacher.id } }),
        db.assignment.count({ where: { createdByTeacherId: teacher.id } }),
        db.grade.count({ where: { gradedByTeacherId: teacher.id } }),
        db.paper.count({ where: { createdByTeacherId: teacher.id } }),
        db.paperMark.count({ where: { markedByTeacherId: teacher.id } }),
        db.conversation.count({ where: { teacherId: teacher.id } }),
      ]);
    if (
      classSubjectCount ||
      attendanceCount ||
      assignmentCount ||
      gradeCount ||
      paperCount ||
      paperMarkCount ||
      conversationCount
    ) {
      throw new HttpError(
        409,
        "Cannot delete this teacher while teaching, attendance, grade, assignment, paper, or conversation records refer to them.",
      );
    }
  }

  if (parent) {
    const [studentLinkCount, conversationCount] = await Promise.all([
      db.studentParent.count({ where: { parentId: parent.id } }),
      db.conversation.count({ where: { parentId: parent.id } }),
    ]);
    if (studentLinkCount || conversationCount) {
      throw new HttpError(
        409,
        "Cannot delete this parent while student links or conversations refer to them.",
      );
    }
  }

  await db.$transaction(async (tx) => {
    const operations: Array<() => Promise<unknown>> = [
    ...(student
      ? [
          () => tx.grade.deleteMany({
            where: { enrollment: { studentId: student.id } },
          }),
          () => tx.paperMark.deleteMany({
            where: { enrollment: { studentId: student.id } },
          }),
          () => tx.attendance.deleteMany({
            where: { enrollment: { studentId: student.id } },
          }),
          () => tx.paymentIntent.deleteMany({ where: { studentId: student.id } }),
          () => tx.enrollment.deleteMany({ where: { studentId: student.id } }),
          () => tx.studentParent.deleteMany({ where: { studentId: student.id } }),
          () => tx.feeAssessment.deleteMany({ where: { studentId: student.id } }),
          () => tx.studentAccount.delete({ where: { id: student.id } }),
        ]
      : []),
    ...(teacher
      ? [() => tx.teacherAccount.delete({ where: { id: teacher.id } })]
      : []),
    ...(parent
      ? [() => tx.parentAccount.delete({ where: { id: parent.id } })]
      : []),
    () => tx.user.delete({ where: { id: userId } }),
    ];
    for (const operation of operations) await operation();
  });
};

export const deleteStudentAccount = async (studentId: string) => {
  const student = await db.studentAccount.findUnique({
    where: { id: studentId },
    select: { userId: true },
  });
  if (!student) throw new HttpError(404, "Student not found");
  await deleteUserAccount(student.userId);
};
