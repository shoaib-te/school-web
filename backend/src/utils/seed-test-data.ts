import 'dotenv/config'
import bcrypt from 'bcrypt'
import { connectDatabase, db } from '../config/prisma.js'

const marker = 'TEST DATA ONLY'

async function ensureUser(
  email: string,
  fullName: string,
  role: 'teacher' | 'parent' | 'student',
  passwordHash: string,
) {
  const existing = await db.user.findUnique({ where: { email } })
  if (existing) {
    if (existing.role !== role || existing.fullName !== fullName) {
      throw new Error(`Refusing to use existing non-test account ${email}.`)
    }
    return existing
  }
  return db.user.create({
    data: { email, fullName, role, passwordHash },
  })
}

async function main() {
  await connectDatabase()
  const testPassword = process.env.TEST_SEED_PASSWORD
  if (!testPassword || testPassword.length < 12) {
    throw new Error('Set TEST_SEED_PASSWORD (at least 12 characters) in backend/.env before running this seed.')
  }
  if (testPassword.startsWith('replace-with-')) {
    throw new Error('Replace the TEST_SEED_PASSWORD placeholder in backend/.env before running this seed.')
  }

  const passwordHash = await bcrypt.hash(testPassword, 12)
  const today = new Date()
  const attendanceDate = new Date(Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  ))
  const dueDate = new Date(Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth() + 1,
    today.getUTCDate(),
  ))
  const assignmentDueDate = new Date(today)
  assignmentDueDate.setDate(assignmentDueDate.getDate() + 7)
  const secondAssignmentDueDate = new Date(today)
  secondAssignmentDueDate.setDate(secondAssignmentDueDate.getDate() + 14)

  const teacherUser = await ensureUser(
    'test.teacher@school-portal.example.test',
    `${marker} Teacher`,
    'teacher',
    passwordHash,
  )
  const parentUser = await ensureUser(
    'test.parent@school-portal.example.test',
    `${marker} Parent`,
    'parent',
    passwordHash,
  )
  const firstStudentUser = await ensureUser(
    'test.student1@school-portal.example.test',
    `${marker} Student One`,
    'student',
    passwordHash,
  )
  const secondStudentUser = await ensureUser(
    'test.student2@school-portal.example.test',
    `${marker} Student Two`,
    'student',
    passwordHash,
  )

  const teacher = await db.teacherAccount.findUnique({ where: { userId: teacherUser.id } })
    ?? await db.teacherAccount.create({
      data: {
        userId: teacherUser.id,
        employeeNumber: 'TEST-EMP-001',
        hireDate: new Date('2026-01-01T00:00:00.000Z'),
      },
    })
  const parent = await db.parentAccount.findUnique({ where: { userId: parentUser.id } })
    ?? await db.parentAccount.create({
      data: { userId: parentUser.id, phone: '+10000000000' },
    })
  const firstStudent = await db.studentAccount.findUnique({ where: { userId: firstStudentUser.id } })
    ?? await db.studentAccount.create({
      data: {
        userId: firstStudentUser.id,
        admissionNumber: 'TEST-STU-001',
        dateOfBirth: new Date('2015-01-01T00:00:00.000Z'),
      },
    })
  const secondStudent = await db.studentAccount.findUnique({ where: { userId: secondStudentUser.id } })
    ?? await db.studentAccount.create({
      data: {
        userId: secondStudentUser.id,
        admissionNumber: 'TEST-STU-002',
        dateOfBirth: new Date('2016-01-01T00:00:00.000Z'),
      },
    })

  const schoolClass = await db.class.findFirst({
    where: { name: `${marker} Class 5A`, gradeLevel: '45%' },
  }) ?? await db.class.create({
    data: { name: `${marker} Class 5A`, gradeLevel: '45%' },
  })

  const existingMath = await db.subject.findUnique({ where: { code: 'TEST-MATH' } })
  if (existingMath && existingMath.name !== `${marker} Mathematics`) {
    throw new Error('TEST-MATH is already assigned to a non-test subject.')
  }
  const math = existingMath ?? await db.subject.create({
      data: { name: `${marker} Mathematics`, code: 'TEST-MATH' },
    })
  const existingScience = await db.subject.findUnique({ where: { code: 'TEST-SCI' } })
  if (existingScience && existingScience.name !== `${marker} Science`) {
    throw new Error('TEST-SCI is already assigned to a non-test subject.')
  }
  const science = existingScience ?? await db.subject.create({
      data: { name: `${marker} Science`, code: 'TEST-SCI' },
    })

  const mathClassSubject = await db.classSubject.findFirst({
    where: { classId: schoolClass.id, subjectId: math.id, teacherId: teacher.id },
  }) ?? await db.classSubject.create({
    data: { classId: schoolClass.id, subjectId: math.id, teacherId: teacher.id },
  })
  const scienceClassSubject = await db.classSubject.findFirst({
    where: { classId: schoolClass.id, subjectId: science.id, teacherId: teacher.id },
  }) ?? await db.classSubject.create({
    data: { classId: schoolClass.id, subjectId: science.id, teacherId: teacher.id },
  })

  const firstEnrollment = await db.enrollment.findUnique({
    where: { studentId_classId: { studentId: firstStudent.id, classId: schoolClass.id } },
  }) ?? await db.enrollment.create({
    data: { studentId: firstStudent.id, classId: schoolClass.id },
  })
  const secondEnrollment = await db.enrollment.findUnique({
    where: { studentId_classId: { studentId: secondStudent.id, classId: schoolClass.id } },
  }) ?? await db.enrollment.create({
    data: { studentId: secondStudent.id, classId: schoolClass.id },
  })

  for (const student of [firstStudent, secondStudent]) {
    const link = await db.studentParent.findUnique({
      where: { studentId_parentId: { studentId: student.id, parentId: parent.id } },
    })
    if (!link) {
      await db.studentParent.create({
        data: { studentId: student.id, parentId: parent.id, relationship: 'Parent' },
      })
    }
  }

  const attendanceRecords = [
    { enrollment: firstEnrollment, classSubject: mathClassSubject, status: 'present' },
    { enrollment: secondEnrollment, classSubject: mathClassSubject, status: 'late' },
  ]
  for (const item of attendanceRecords) {
    const existing = await db.attendance.findFirst({
      where: {
        enrollmentId: item.enrollment.id,
        classSubjectId: item.classSubject.id,
        attendanceDate,
      },
    })
    if (!existing) {
      await db.attendance.create({
        data: {
          enrollmentId: item.enrollment.id,
          classSubjectId: item.classSubject.id,
          attendanceDate,
          status: item.status,
          markedByTeacherId: teacher.id,
        },
      })
    }
  }

  const firstAssignment = await db.assignment.findFirst({
    where: { classSubjectId: mathClassSubject.id, title: `${marker} Fractions Practice` },
  }) ?? await db.assignment.create({
    data: {
      classSubjectId: mathClassSubject.id,
      createdByTeacherId: teacher.id,
      title: `${marker} Fractions Practice`,
      description: 'Synthetic assignment record for testing the school portal.',
      dueAt: assignmentDueDate,
      maxPoints: '100.00',
    },
  })
  const secondAssignment = await db.assignment.findFirst({
    where: { classSubjectId: scienceClassSubject.id, title: `${marker} Plant Observation` },
  }) ?? await db.assignment.create({
    data: {
      classSubjectId: scienceClassSubject.id,
      createdByTeacherId: teacher.id,
      title: `${marker} Plant Observation`,
      description: 'Synthetic assignment record for testing the school portal.',
      dueAt: secondAssignmentDueDate,
      maxPoints: '50.00',
    },
  })

  const grades = [
    { assignmentId: firstAssignment.id, enrollmentId: firstEnrollment.id, pointsEarned: '88.00' },
    { assignmentId: secondAssignment.id, enrollmentId: secondEnrollment.id, pointsEarned: '42.00' },
  ]
  for (const grade of grades) {
    const existing = await db.grade.findUnique({
      where: {
        assignmentId_enrollmentId: {
          assignmentId: grade.assignmentId,
          enrollmentId: grade.enrollmentId,
        },
      },
    })
    if (!existing) {
      await db.grade.create({
        data: {
          ...grade,
          gradedByTeacherId: teacher.id,
          feedback: 'Synthetic feedback for testing.',
        },
      })
    }
  }

  const announcementTitle = `${marker} Portal test announcement`
  const announcement = await db.announcement.findFirst({
    where: { createdByUserId: teacherUser.id, title: announcementTitle },
  }) ?? await db.announcement.create({
    data: {
      createdByUserId: teacherUser.id,
      title: announcementTitle,
      body: 'Synthetic announcement record for testing live portal data.',
    },
  })
  const announcementClass = await db.announcementClass.findUnique({
    where: { announcementId_classId: { announcementId: announcement.id, classId: schoolClass.id } },
  })
  if (!announcementClass) {
    await db.announcementClass.create({
      data: { announcementId: announcement.id, classId: schoolClass.id },
    })
  }

  const feeTypeName = `${marker} Activity Fee`
  const feeType = await db.feeType.findFirst({ where: { name: feeTypeName } })
    ?? await db.feeType.create({
      data: { name: feeTypeName, description: 'Synthetic fee type for testing.' },
    })
  const firstAssessment = await db.feeAssessment.findFirst({
    where: { studentId: firstStudent.id, feeTypeId: feeType.id, dueDate },
  }) ?? await db.feeAssessment.create({
    data: {
      studentId: firstStudent.id,
      feeTypeId: feeType.id,
      amount: '400.00',
      dueDate,
      status: 'pending',
    },
  })
  const secondAssessment = await db.feeAssessment.findFirst({
    where: { studentId: secondStudent.id, feeTypeId: feeType.id, dueDate },
  }) ?? await db.feeAssessment.create({
    data: {
      studentId: secondStudent.id,
      feeTypeId: feeType.id,
      amount: '75.00',
      dueDate,
      status: 'pending',
    },
  })

  const paymentReference = `TEST-DATA-PORTAL-PAYMENT-${firstAssessment.id}`
  const payment = await db.payment.findFirst({ where: { reference: paymentReference } })
    ?? await db.payment.create({
      data: {
        studentId: firstStudent.id,
        amount: '100.00',
        paymentMethod: 'test',
        reference: paymentReference,
      },
    })
  const allocation = await db.paymentAllocation.findUnique({
    where: { paymentId_feeAssessmentId: { paymentId: payment.id, feeAssessmentId: firstAssessment.id } },
  })
  if (!allocation) {
    await db.paymentAllocation.create({
      data: {
        paymentId: payment.id,
        feeAssessmentId: firstAssessment.id,
        allocatedAmount: '100.00',
      },
    })
    await db.feeAssessment.update({
      where: { id: firstAssessment.id },
      data: { status: 'partial' },
    })
  }

  const conversation = await db.conversation.findFirst({
    where: { parentId: parent.id, teacherId: teacher.id },
  }) ?? await db.conversation.create({
    data: { parentId: parent.id, teacherId: teacher.id },
  })
  const messageBody = `${marker}: sample conversation message.`
  const message = await db.message.findFirst({
    where: {
      conversationId: conversation.id,
      senderUserId: parentUser.id,
      body: messageBody,
    },
  })
  if (!message) {
    await db.message.create({
      data: {
        conversationId: conversation.id,
        senderUserId: parentUser.id,
        body: messageBody,
      },
    })
  }

  console.log('Test data is ready. Existing matching records were reused; no records were deleted.')
  console.log('Test logins: test.teacher@school-portal.example.test, test.parent@school-portal.example.test, test.student1@school-portal.example.test, test.student2@school-portal.example.test')
  console.log('Use the password configured locally in TEST_SEED_PASSWORD.')
  console.log(`Created or reused assessments: ${firstAssessment.id}, ${secondAssessment.id}`)
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Test data seeding failed:', message.replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/g, 'mongodb://[redacted]@'))
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
