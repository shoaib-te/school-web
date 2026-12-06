import { useMemo, useState, type FormEvent } from 'react'
import { MaterialIcon } from '../components/MaterialIcon'
import { AssignmentList, ProgressList } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { Panel } from '../components/Panel'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, recordFrom, rowsFrom } from '../lib/backendData'
import {
  useBackendMutationMutation,
  useBackendQueryQuery,
  useCurrentUserQuery,
} from '../store/api'
import type { UserRole } from '../types/school'
import { pageDescriptions } from './pageDescriptions'

interface DraftGrade {
  pointsEarned: string
  feedback: string
}

function TeacherAssignmentWorkspace() {
  const [createError, setCreateError] = useState('')
  const [gradeError, setGradeError] = useState('')
  const [gradeSuccess, setGradeSuccess] = useState('')
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('')
  const [drafts, setDrafts] = useState<Record<string, DraftGrade>>({})
  const [createAssignment, { isLoading: creating }] = useBackendMutationMutation()
  const [saveGrades, { isLoading: savingGrades }] = useBackendMutationMutation()
  const {
    data: classesData,
    error: classesError,
    isLoading: classesLoading,
  } = useBackendQueryQuery({ path: '/teachers/me/classes' })
  const {
    data: assignmentsData,
    error: assignmentsError,
    isLoading: assignmentsLoading,
  } = useBackendQueryQuery({ path: '/assignments' })
  const assignments = useMemo(() => rowsFrom(assignmentsData), [assignmentsData])
  const classSubjects = useMemo(
    () => rowsFrom(classesData).map((item) => {
      const row = recordFrom(item)
      const subject = recordFrom(row.subject)
      const schoolClass = recordFrom(row.schoolClass)
      return {
        id: item.id,
        subject: { name: typeof subject.name === 'string' ? subject.name : undefined },
        schoolClass: {
          name: typeof schoolClass.name === 'string' ? schoolClass.name : undefined,
          gradeLevel: typeof schoolClass.gradeLevel === 'string' ? schoolClass.gradeLevel : undefined,
        },
      }
    }),
    [classesData],
  )
  const {
    data: rosterData,
    error: rosterError,
    isLoading: rosterLoading,
  } = useBackendQueryQuery(
    { path: `/assignments/${selectedAssignmentId}/roster` },
    { skip: !selectedAssignmentId },
  )
  const roster = useMemo(() => rowsFrom(rosterData), [rosterData])
  const selectedAssignment = assignments.find((assignment) => assignment.id === selectedAssignmentId)
  const selectedAssignmentRecord = recordFrom(selectedAssignment)
  const maxPoints = Number(selectedAssignmentRecord.maxPoints ?? 0)

  const submitAssignment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCreateError('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await createAssignment({
        path: '/assignments',
        method: 'POST',
        body: {
          classSubjectId: String(form.get('classSubjectId') ?? ''),
          title: String(form.get('title') ?? ''),
          description: String(form.get('description') ?? ''),
          dueAt: new Date(`${String(form.get('dueAt'))}T23:59:59.999Z`).toISOString(),
          maxPoints: Number(form.get('maxPoints')),
        },
      }).unwrap()
      formElement.reset()
    } catch (error) {
      setCreateError(getApiErrorMessage(error))
    }
  }

  const submitGrades = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setGradeError('')
    setGradeSuccess('')
    const grades = roster.flatMap((entry) => {
      const row = recordFrom(entry)
      const previous = recordFrom(row.grade)
      const draft = drafts[String(row.enrollmentId)] ?? {
        pointsEarned: previous.pointsEarned === undefined ? '' : String(previous.pointsEarned),
        feedback: String(previous.feedback ?? ''),
      }
      if (draft.pointsEarned.trim() === '') return []
      return [{
        enrollmentId: String(row.enrollmentId),
        pointsEarned: Number(draft.pointsEarned),
        feedback: draft.feedback,
      }]
    })
    if (!grades.length) {
      setGradeError('Enter a score for at least one student before saving.')
      return
    }
    try {
      await saveGrades({
        path: '/grades/bulk',
        method: 'POST',
        body: { assignmentId: selectedAssignmentId, grades },
      }).unwrap()
      setDrafts({})
      setGradeSuccess(`Saved grades for ${grades.length} student${grades.length === 1 ? '' : 's'}.`)
    } catch (error) {
      setGradeError(getApiErrorMessage(error))
    }
  }

  return (
    <div className="space-y-4">
      <Panel title="Create an assignment" subtitle="Publish classwork for every active student enrolled in a class">
        <form onSubmit={submitAssignment} className="grid gap-3 sm:grid-cols-2">
          <label className="text-[11px] font-semibold text-[#526357] sm:col-span-2">
            Class and subject
            <select
              name="classSubjectId"
              required
              defaultValue=""
              disabled={classesLoading || classSubjects.length === 0}
              className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal disabled:opacity-60"
            >
              <option value="" disabled>{classesLoading ? 'Loading your classes…' : 'Choose a class and subject'}</option>
              {classSubjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.schoolClass?.gradeLevel} · {item.schoolClass?.name} — {item.subject?.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[#526357] sm:col-span-2">
            Assignment title
            <input name="title" required maxLength={200} className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-[#526357] sm:col-span-2">
            Instructions
            <textarea name="description" rows={3} className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-[#526357]">
            Due date
            <input name="dueAt" type="date" required min={new Date().toISOString().slice(0, 10)} className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-[#526357]">
            Maximum points
            <input name="maxPoints" type="number" min="0.01" step="0.01" required className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          {(classesError || createError) && (
            <p role="alert" className="text-xs text-red-700 sm:col-span-2">
              {createError || getApiErrorMessage(classesError)}
            </p>
          )}
          {!classesLoading && !classesError && classSubjects.length === 0 && (
            <p className="text-xs text-[#879186] sm:col-span-2">No classes are assigned to your teacher account yet.</p>
          )}
          <button type="submit" disabled={creating || classSubjects.length === 0} className="w-fit rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60 sm:col-span-2">
            {creating ? 'Publishing…' : 'Publish assignment'}
          </button>
        </form>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
        <Panel title="Your assignments" subtitle="Choose an assignment to enter or update grades">
          {assignmentsLoading && <p className="py-5 text-xs text-[#879186]">Loading assignments…</p>}
          {assignmentsError && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(assignmentsError)}</p>}
          <div className="divide-y divide-[#edf0e9]">
            {assignments.map((item) => {
              const row = recordFrom(item)
              const classSubject = recordFrom(row.classSubject)
              const classRecord = recordFrom(classSubject.schoolClass)
              const subject = recordFrom(classSubject.subject)
              const isSelected = row.id === selectedAssignmentId
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setSelectedAssignmentId(item.id)
                    setDrafts({})
                    setGradeError('')
                    setGradeSuccess('')
                  }}
                  className={`flex w-full items-start gap-3 py-3 text-left first:pt-0 last:pb-0 ${isSelected ? 'text-[#314b39]' : ''}`}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f2f4ef] text-[#607462]">
                    <MaterialIcon className="text-[18px]">description</MaterialIcon>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold">{String(row.title ?? 'Assignment')}</span>
                    <span className="mt-1 block text-[10px] text-[#89948a]">
                      {String(classRecord.name ?? 'Class')} · {String(subject.name ?? 'Subject')} · Due {displayDate(row.dueAt)}
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold text-[#657566]">{String(row.maxPoints ?? '')} pts</span>
                </button>
              )
            })}
            {!assignmentsLoading && !assignmentsError && assignments.length === 0 && (
              <p className="py-5 text-xs text-[#879186]">No assignments have been published yet.</p>
            )}
          </div>
        </Panel>

        <Panel
          title={selectedAssignmentId ? `Grade students${maxPoints ? ` · ${maxPoints} points` : ''}` : 'Student grading roster'}
          subtitle={selectedAssignmentId ? String(selectedAssignmentRecord.title ?? 'Enter scores and feedback') : 'Select an assignment to load its students'}
        >
          {!selectedAssignmentId && <p className="py-5 text-xs text-[#879186]">Choose an assignment from the list to see the enrolled students.</p>}
          {selectedAssignmentId && rosterLoading && <p className="py-5 text-xs text-[#879186]">Loading enrolled students…</p>}
          {rosterError && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(rosterError)}</p>}
          {selectedAssignmentId && !rosterLoading && !rosterError && roster.length === 0 && (
            <p className="py-5 text-xs text-[#879186]">There are no active students enrolled in this class.</p>
          )}
          {selectedAssignmentId && roster.length > 0 && (
            <form onSubmit={submitGrades} className="space-y-3">
              {roster.map((entry) => {
                const row = recordFrom(entry)
                const student = recordFrom(row.student)
                const user = recordFrom(student.user)
                const grade = recordFrom(row.grade)
                const enrollmentId = String(row.enrollmentId)
                const draft = drafts[enrollmentId] ?? {
                  pointsEarned: grade.pointsEarned === undefined ? '' : String(grade.pointsEarned),
                  feedback: String(grade.feedback ?? ''),
                }
                return (
                  <div key={enrollmentId} className="grid gap-2 rounded-xl border border-[#edf0e9] p-3 sm:grid-cols-[1fr_110px]">
                    <div className="min-w-0 self-center">
                      <p className="truncate text-xs font-semibold text-[#35463a]">{String(user.fullName ?? 'Student')}</p>
                      <p className="mt-1 truncate text-[10px] text-[#89948a]">{String(user.email ?? '')}</p>
                    </div>
                    <label className="text-[10px] font-semibold text-[#526357]">
                      Score / {maxPoints}
                      <input
                        aria-label={`Score for ${String(user.fullName ?? 'student')}`}
                        type="number"
                        min="0"
                        max={maxPoints}
                        step="0.01"
                        value={draft.pointsEarned}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [enrollmentId]: { ...draft, pointsEarned: event.target.value },
                        }))}
                        className="mt-1 block w-full rounded-lg border border-[#e5e9df] px-2.5 py-2 text-xs font-normal"
                      />
                    </label>
                    <label className="text-[10px] font-semibold text-[#526357] sm:col-span-2">
                      Feedback
                      <input
                        aria-label={`Feedback for ${String(user.fullName ?? 'student')}`}
                        value={draft.feedback}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [enrollmentId]: { ...draft, feedback: event.target.value },
                        }))}
                        className="mt-1 block w-full rounded-lg border border-[#e5e9df] px-2.5 py-2 text-xs font-normal"
                      />
                    </label>
                  </div>
                )
              })}
              {gradeError && <p role="alert" className="text-xs text-red-700">{gradeError}</p>}
              {gradeSuccess && <p role="status" className="text-xs text-[#426645]">{gradeSuccess}</p>}
              <button type="submit" disabled={savingGrades} className="w-fit rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60">
                {savingGrades ? 'Saving grades…' : 'Save grades'}
              </button>
            </form>
          )}
        </Panel>
      </div>
    </div>
  )
}

function LearnerAssignments() {
  const { data: user } = useCurrentUserQuery()
  const studentId = user?.role === 'student' ? user.studentAccount?.id : undefined
  const { data: childrenData, error: childrenError, isLoading: childrenLoading } = useBackendQueryQuery(
    { path: '/parents/me/children' },
    { skip: user?.role !== 'parent' },
  )
  const children = useMemo(() => rowsFrom(childrenData), [childrenData])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const firstChildStudent = recordFrom(recordFrom(children[0]).student)
  const selectedChild = children
    .map((child) => recordFrom(recordFrom(child).student))
    .find((child) => child.id === selectedStudentId)
  const resolvedStudentId = studentId
    ?? selectedStudentId
    ?? (typeof firstChildStudent.id === 'string' ? firstChildStudent.id : '')
  const { data: studentData, error: studentError, isLoading: studentLoading } = useBackendQueryQuery(
    { path: `/students/${resolvedStudentId}` },
    { skip: !resolvedStudentId },
  )
  const { data: assignmentsData, error: assignmentsError, isLoading: assignmentsLoading } =
    useBackendQueryQuery({ path: '/assignments' })
  const { data: gradesData, error: gradesError, isLoading: gradesLoading } = useBackendQueryQuery(
    { path: `/students/${resolvedStudentId}/grades` },
    { skip: !resolvedStudentId },
  )
  const student = recordFrom(studentData)
  const activeStudent = selectedChild ?? student
  const enrollments = Array.isArray(activeStudent.enrollments) ? activeStudent.enrollments : []
  const classIds = new Set(enrollments
    .map((enrollment) => String(recordFrom(enrollment).classId ?? ''))
    .filter(Boolean))
  const assignments = useMemo(() => rowsFrom(assignmentsData), [assignmentsData])
  const grades = useMemo(() => rowsFrom(gradesData), [gradesData])
  const gradeByAssignment = new Map(grades.map((grade) => [String(recordFrom(grade).assignmentId), recordFrom(grade)]))
  const visibleAssignments = assignments.filter((assignment) => {
    const classSubject = recordFrom(recordFrom(assignment).classSubject)
    const classRecord = recordFrom(classSubject.schoolClass)
    return classIds.has(String(classRecord.id ?? classSubject.classId ?? ''))
  })

  return (
    <div className="space-y-4">
      {user?.role === 'parent' && children.length > 1 && (
        <label className="block text-xs font-semibold text-[#526357]">
          Student
          <select
            value={resolvedStudentId}
            onChange={(event) => setSelectedStudentId(event.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs"
          >
            {children.map((child) => {
              const linkedStudent = recordFrom(recordFrom(child).student)
              return (
                <option key={String(linkedStudent.id)} value={String(linkedStudent.id)}>
                  {String(recordFrom(linkedStudent.user).fullName ?? 'Student')}
                </option>
              )
            })}
          </select>
        </label>
      )}
      {childrenError && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(childrenError)}</p>}
      {studentError && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(studentError)}</p>}
      {gradesError && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(gradesError)}</p>}
      {assignmentsError && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(assignmentsError)}</p>}
      {(childrenLoading || studentLoading || assignmentsLoading || gradesLoading) && (
        <p className="py-4 text-xs text-[#879186]">Loading classwork and grades…</p>
      )}
      {!resolvedStudentId && !childrenLoading && (
        <Panel title="Assignments" subtitle="Classwork for your student">
          <p className="py-3 text-xs text-[#879186]">No linked student account was found.</p>
        </Panel>
      )}
      {resolvedStudentId && (
        <Panel title="Class assignments" subtitle="Your classwork, due dates, scores, and teacher feedback">
          {!studentLoading && !assignmentsLoading && !gradesLoading && !visibleAssignments.length && (
            <p className="py-5 text-center text-xs text-[#879186]">No assignments are available for this student’s active classes.</p>
          )}
          <div className="divide-y divide-[#edf0e9]">
            {visibleAssignments.map((item) => {
              const row = recordFrom(item)
              const classSubject = recordFrom(row.classSubject)
              const subject = recordFrom(classSubject.subject)
              const schoolClass = recordFrom(classSubject.schoolClass)
              const grade = gradeByAssignment.get(item.id)
              return (
                <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f2f4ef] text-[#607462]">
                      <MaterialIcon className="text-[19px]">description</MaterialIcon>
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h2 className="text-xs font-semibold text-[#35463a]">{String(row.title ?? 'Assignment')}</h2>
                          <p className="mt-1 text-[10px] text-[#89948a]">
                            {String(schoolClass.gradeLevel ?? '')} {String(schoolClass.name ?? '')} · {String(subject.name ?? 'Subject')} · Due {displayDate(row.dueAt)}
                          </p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${grade ? 'bg-[#edf4e9] text-[#4e714d]' : 'bg-[#f3f2ec] text-[#777d70]'}`}>
                          {grade ? `Graded · ${String(grade.pointsEarned)} / ${String(row.maxPoints)}` : 'Not graded yet'}
                        </span>
                      </div>
                      {typeof row.description === 'string' && row.description && (
                        <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-[#67756a]">{String(row.description)}</p>
                      )}
                      {grade && typeof grade.feedback === 'string' && grade.feedback && (
                        <p className="mt-3 rounded-lg bg-[#f7f8f5] px-3 py-2 text-xs text-[#526357]">
                          <span className="font-semibold">Teacher feedback: </span>{grade.feedback}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </Panel>
      )}
    </div>
  )
}

export function AssignmentsPage({ role }: { role: UserRole }) {
  const isTeacher = role === 'Teacher'
  const isAdministrator = role === 'Administrator'
  return (
    <>
      <PageHeading
        eyebrow={isTeacher ? 'Teaching workspace' : 'Learning workspace'}
        title={isTeacher ? 'Assignments & grading' : 'Assignments'}
        description={pageDescriptions.assignments}
      />
      {isTeacher ? (
        <TeacherAssignmentWorkspace />
      ) : isAdministrator ? (
        <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
          <Panel title="School assignments" subtitle="Assignments across all classes">
            <AssignmentList />
          </Panel>
          <ProgressList />
        </div>
      ) : (
        <LearnerAssignments />
      )}
    </>
  )
}
