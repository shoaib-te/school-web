import { useMemo, useState, type FormEvent } from 'react'
import type { ApiUser } from '../store/api'
import {
  useBackendMutationMutation,
  useBackendQueryQuery,
  useCurrentUserQuery,
} from '../store/api'
import type { UserRole } from '../types/school'
import { displayDate, recordFrom, rowsFrom } from '../lib/backendData'
import { getApiErrorMessage } from '../lib/api'
import { PageHeading } from '../components/PageHeading'
import { Panel } from '../components/Panel'
import { pageDescriptions } from './pageDescriptions'

function LearnerPaperResults({ user }: { user: ApiUser | undefined }) {
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const { data: childrenData, error: childrenError, isLoading: childrenLoading } = useBackendQueryQuery(
    { path: '/parents/me/children' },
    { skip: user?.role !== 'parent' },
  )
  const children = useMemo(() => rowsFrom(childrenData), [childrenData])
  const firstStudent = recordFrom(recordFrom(children[0]).student)
  const studentId = user?.role === 'student'
    ? user.studentAccount?.id ?? ''
    : selectedStudentId || String(firstStudent.id ?? '')
  const { data, error, isLoading } = useBackendQueryQuery(
    { path: `/students/${studentId}/papers` },
    { skip: !studentId },
  )
  const results = rowsFrom(data)
  const summary = recordFrom(recordFrom(data).summary)

  return (
    <div className="space-y-4">
      {user?.role === 'parent' && children.length > 0 && (
        <label className="block text-xs font-semibold text-[#526357]">
          Student
          <select
            value={studentId}
            onChange={(event) => setSelectedStudentId(event.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs"
          >
            {children.map((child) => {
              const student = recordFrom(recordFrom(child).student)
              return (
                <option key={String(student.id)} value={String(student.id)}>
                  {String(recordFrom(student.user).fullName ?? 'Student')}
                </option>
              )
            })}
          </select>
        </label>
      )}
      {childrenError && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(childrenError)}</p>}
      {childrenLoading && <p className="py-3 text-xs text-[#879186]">Loading linked students…</p>}
      {!studentId && !childrenLoading && !childrenError && (
        <p className="py-4 text-xs text-[#879186]">No linked student account was found.</p>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {isLoading && <p className="py-4 text-xs text-[#879186]">Loading exam results…</p>}

      {studentId && !isLoading && !error && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <ResultStat label="Marks obtained" value={String(summary.marksObtained ?? 0)} />
            <ResultStat label="Total marks" value={String(summary.totalMarks ?? 0)} />
            <ResultStat
              label="Overall percentage"
              value={summary.percentage === null || summary.percentage === undefined ? '—' : `${summary.percentage}%`}
            />
          </div>
          <Panel title="Paper results" subtitle={`${String(summary.papersMarked ?? 0)} graded paper(s); unmarked papers are not counted as zero`}>
            {results.length === 0 && <p className="py-5 text-center text-xs text-[#879186]">No exam papers or results are available yet.</p>}
            <div className="divide-y divide-[#edf0e9]">
              {results.map((item) => {
                const paper = recordFrom(item)
                const classSubject = recordFrom(paper.classSubject)
                const subject = recordFrom(classSubject.subject)
                const schoolClass = recordFrom(classSubject.schoolClass)
                const mark = recordFrom(paper.mark)
                const isMarked = paper.mark !== null && paper.mark !== undefined
                return (
                  <article key={item.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[#35463a]">{String(paper.title ?? 'Exam paper')}</h3>
                      <p className="mt-1 text-[11px] text-[#89948a]">
                        {String(subject.name ?? 'Subject')} · {String(schoolClass.name ?? 'Class')} · {displayDate(paper.examDate)}
                      </p>
                      {typeof mark.feedback === 'string' && mark.feedback && (
                        <p className="mt-2 text-xs text-[#67756a]">{mark.feedback}</p>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${isMarked ? 'bg-[#edf4e9] text-[#4e714d]' : 'bg-[#f3f4f1] text-[#7c877d]'}`}>
                      {isMarked ? `${String(mark.marksObtained ?? 0)} / ${String(paper.maxMarks ?? 0)}` : 'Not marked'}
                    </span>
                  </article>
                )
              })}
            </div>
          </Panel>
        </>
      )}
    </div>
  )
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#e9ebe4] bg-white p-4">
      <p className="text-[10px] font-semibold tracking-wide text-[#839084] uppercase">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold text-[#344b38]">{value}</p>
    </div>
  )
}

interface MarkDraft {
  marksObtained: string
  feedback: string
}

function PaperManagementWorkspace({ role }: { role: 'Administrator' | 'Teacher' }) {
  const [selectedPaperId, setSelectedPaperId] = useState('')
  const [drafts, setDrafts] = useState<Record<string, MarkDraft>>({})
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [createPaper, { isLoading: creating }] = useBackendMutationMutation()
  const [saveMarks, { isLoading: saving }] = useBackendMutationMutation()
  const {
    data: classesData,
    error: classesError,
    isLoading: classesLoading,
  } = useBackendQueryQuery({ path: role === 'Teacher' ? '/teachers/me/classes' : '/class-subjects' })
  const {
    data: papersData,
    error: papersError,
    isLoading: papersLoading,
    refetch: refetchPapers,
  } = useBackendQueryQuery({ path: '/papers' })
  const classSubjects = rowsFrom(classesData)
  const papers = rowsFrom(papersData)
  const paper = papers.find((item) => item.id === selectedPaperId)
  const paperRecord = recordFrom(paper)
  const maxMarks = Number(paperRecord.maxMarks ?? 0)
  const { data: rosterData, error: rosterError, isLoading: rosterLoading, refetch: refetchRoster } = useBackendQueryQuery(
    { path: `/papers/${selectedPaperId}/roster` },
    { skip: !selectedPaperId },
  )
  const roster = rowsFrom(rosterData)

  const submitPaper = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    setFormSuccess('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      const created = recordFrom(await createPaper({
        path: '/papers',
        method: 'POST',
        body: {
          classSubjectId: String(form.get('classSubjectId') ?? ''),
          title: String(form.get('title') ?? ''),
          examDate: new Date(`${String(form.get('examDate'))}T00:00:00.000Z`).toISOString(),
          maxMarks: Number(form.get('maxMarks')),
        },
      }).unwrap())
      formElement.reset()
      await refetchPapers()
      if (typeof created.id === 'string') setSelectedPaperId(created.id)
      setFormSuccess('Paper created. You can now enter marks for its enrolled students.')
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    }
  }

  const submitMarks = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    setFormSuccess('')
    const marks = roster.flatMap((entry) => {
      const row = recordFrom(entry)
      const previous = recordFrom(row.mark)
      const enrollmentId = String(row.enrollmentId)
      const draft = drafts[enrollmentId] ?? {
        marksObtained: previous.marksObtained === undefined ? '' : String(previous.marksObtained),
        feedback: String(previous.feedback ?? ''),
      }
      if (!draft.marksObtained.trim()) return []
      return [{ enrollmentId, marksObtained: Number(draft.marksObtained), feedback: draft.feedback }]
    })
    if (!marks.length) {
      setFormError('Enter marks for at least one student before saving.')
      return
    }
    try {
      await saveMarks({
        path: `/papers/${selectedPaperId}/marks`,
        method: 'PUT',
        body: { marks },
      }).unwrap()
      setDrafts({})
      await Promise.all([refetchRoster(), refetchPapers()])
      setFormSuccess(`Saved marks for ${marks.length} student${marks.length === 1 ? '' : 's'}.`)
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    }
  }

  return (
    <div className="space-y-4">
      <Panel title="Create an exam paper" subtitle={role === 'Teacher' ? 'Set a paper for a class and subject you teach' : 'Set a paper for a school class and subject'}>
        <form onSubmit={submitPaper} className="grid gap-3 sm:grid-cols-2">
          <label className="text-[11px] font-semibold text-[#526357] sm:col-span-2">
            Class and subject
            <select name="classSubjectId" required defaultValue="" disabled={classesLoading || classSubjects.length === 0} className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal">
              <option value="" disabled>{classesLoading ? 'Loading your classes…' : 'Choose a class and subject'}</option>
              {classSubjects.map((item) => {
                const row = recordFrom(item)
                const subject = recordFrom(row.subject)
                const schoolClass = recordFrom(row.schoolClass)
                return <option key={item.id} value={item.id}>{String(schoolClass.gradeLevel ?? '')} · {String(schoolClass.name ?? 'Class')} — {String(subject.name ?? 'Subject')}</option>
              })}
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[#526357] sm:col-span-2">
            Paper title
            <input name="title" required maxLength={200} className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-[#526357]">
            Exam date
            <input name="examDate" type="date" required className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-[#526357]">
            Total marks
            <input name="maxMarks" type="number" min="0.01" step="0.01" required className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal" />
          </label>
          {classesError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{getApiErrorMessage(classesError)}</p>}
          <button type="submit" disabled={creating || classSubjects.length === 0} className="w-fit rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60 sm:col-span-2">
            {creating ? 'Creating paper…' : 'Create paper'}
          </button>
        </form>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
        <Panel title="Your papers" subtitle="Select a paper to enter or update student marks">
          {papersLoading && <p className="py-4 text-xs text-[#879186]">Loading papers…</p>}
          {papersError && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(papersError)}</p>}
          {!papersLoading && !papersError && papers.length === 0 && <p className="py-4 text-xs text-[#879186]">No papers are available yet.</p>}
          <div className="space-y-2">
            {papers.map((item) => {
              const row = recordFrom(item)
              const classSubject = recordFrom(row.classSubject)
              const schoolClass = recordFrom(classSubject.schoolClass)
              const subject = recordFrom(classSubject.subject)
              return (
                <button key={item.id} type="button" onClick={() => { setSelectedPaperId(item.id); setDrafts({}); setFormError(''); setFormSuccess('') }} className={`w-full rounded-xl border p-3 text-left ${selectedPaperId === item.id ? 'border-[#809d75] bg-[#f2f6ef]' : 'border-[#edf0e9] hover:bg-[#fafbf8]'}`}>
                  <span className="block text-xs font-semibold text-[#35463a]">{String(row.title ?? 'Exam paper')}</span>
                  <span className="mt-1 block text-[10px] text-[#89948a]">{String(schoolClass.name ?? 'Class')} · {String(subject.name ?? 'Subject')} · {displayDate(row.examDate)}</span>
                </button>
              )
            })}
          </div>
        </Panel>

        <Panel title={selectedPaperId ? `Enter marks · ${maxMarks} total` : 'Student marks'} subtitle={selectedPaperId ? String(paperRecord.title ?? 'Paper result roster') : 'Choose a paper to load its active students'}>
          {!selectedPaperId && <p className="py-5 text-xs text-[#879186]">Choose a paper to see the enrolled students.</p>}
          {selectedPaperId && rosterLoading && <p className="py-5 text-xs text-[#879186]">Loading student roster…</p>}
          {rosterError && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(rosterError)}</p>}
          {selectedPaperId && !rosterLoading && !rosterError && roster.length === 0 && <p className="py-5 text-xs text-[#879186]">There are no active students in this class.</p>}
          {selectedPaperId && roster.length > 0 && (
            <form onSubmit={submitMarks} className="space-y-3">
              {roster.map((entry) => {
                const row = recordFrom(entry)
                const student = recordFrom(row.student)
                const account = recordFrom(student.user)
                const previous = recordFrom(row.mark)
                const enrollmentId = String(row.enrollmentId)
                const draft = drafts[enrollmentId] ?? {
                  marksObtained: previous.marksObtained === undefined ? '' : String(previous.marksObtained),
                  feedback: String(previous.feedback ?? ''),
                }
                return (
                  <div key={enrollmentId} className="grid gap-2 rounded-xl border border-[#edf0e9] p-3 sm:grid-cols-[1fr_110px]">
                    <p className="self-center truncate text-xs font-semibold text-[#35463a]">{String(account.fullName ?? 'Student')}</p>
                    <label className="text-[10px] font-semibold text-[#526357]">
                      Marks / {maxMarks}
                      <input type="number" min="0" max={maxMarks} step="0.01" value={draft.marksObtained} onChange={(event) => setDrafts((current) => ({ ...current, [enrollmentId]: { ...draft, marksObtained: event.target.value } }))} className="mt-1 block w-full rounded-lg border border-[#e5e9df] px-2.5 py-2 text-xs font-normal" />
                    </label>
                    <label className="text-[10px] font-semibold text-[#526357] sm:col-span-2">
                      Feedback
                      <input maxLength={2000} value={draft.feedback} onChange={(event) => setDrafts((current) => ({ ...current, [enrollmentId]: { ...draft, feedback: event.target.value } }))} className="mt-1 block w-full rounded-lg border border-[#e5e9df] px-2.5 py-2 text-xs font-normal" />
                    </label>
                  </div>
                )
              })}
              {formError && <p role="alert" className="text-xs text-red-700">{formError}</p>}
              {formSuccess && <p role="status" className="text-xs text-[#426645]">{formSuccess}</p>}
              <button type="submit" disabled={saving} className="w-fit rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60">
                {saving ? 'Saving marks…' : 'Save marks'}
              </button>
            </form>
          )}
        </Panel>
      </div>
    </div>
  )
}

function SchoolPaperResults({ role }: { role: 'Administrator' | 'Teacher' }) {
  const { data, error, isLoading } = useBackendQueryQuery({ path: '/papers' })
  const papers = rowsFrom(data)
  const studentTotals = useMemo(() => {
    const totals = new Map<string, { name: string; obtained: number; possible: number; count: number }>()
    for (const paper of papers) {
      const paperRow = recordFrom(paper)
      const marks = Array.isArray(paperRow.marks) ? paperRow.marks : []
      for (const item of marks) {
        const mark = recordFrom(item)
        const enrollment = recordFrom(mark.enrollment)
        const student = recordFrom(enrollment.student)
        const user = recordFrom(student.user)
        const studentId = String(student.id ?? '')
        if (!studentId) continue
        const total = totals.get(studentId) ?? {
          name: String(user.fullName ?? 'Student'),
          obtained: 0,
          possible: 0,
          count: 0,
        }
        total.obtained = Math.round((total.obtained + Number(mark.marksObtained ?? 0)) * 100) / 100
        total.possible = Math.round((total.possible + Number(paperRow.maxMarks ?? 0)) * 100) / 100
        total.count += 1
        totals.set(studentId, total)
      }
    }
    return [...totals.entries()].map(([id, value]) => ({ id, ...value }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [papers])

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      <Panel title="Student totals" subtitle="Totals include only papers with recorded marks">
        {isLoading && <p className="py-4 text-xs text-[#879186]">Loading results…</p>}
        {!isLoading && studentTotals.length === 0 && <p className="py-4 text-xs text-[#879186]">No student marks have been recorded yet.</p>}
        {studentTotals.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="text-[10px] text-[#839084]">
                <tr><th className="pb-2 font-semibold">Student</th><th className="pb-2 font-semibold">Papers marked</th><th className="pb-2 font-semibold">Marks obtained</th><th className="pb-2 font-semibold">Total marks</th><th className="pb-2 font-semibold">Result</th></tr>
              </thead>
              <tbody className="divide-y divide-[#edf0e9]">
                {studentTotals.map((student) => (
                  <tr key={student.id}>
                    <td className="py-3 font-semibold text-[#35463a]">{student.name}</td>
                    <td className="py-3 text-[#67756a]">{student.count}</td>
                    <td className="py-3 text-[#67756a]">{student.obtained}</td>
                    <td className="py-3 text-[#67756a]">{student.possible}</td>
                    <td className="py-3 font-semibold text-[#4e714d]">{student.possible ? `${Math.round(student.obtained / student.possible * 10000) / 100}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title={role === 'Teacher' ? 'Your paper marks' : 'All paper marks'} subtitle="Marks are grouped by exam paper and class subject">
        {papers.length === 0 && !isLoading && <p className="py-4 text-xs text-[#879186]">No papers are available.</p>}
        <div className="space-y-3">
          {papers.map((item) => {
            const paper = recordFrom(item)
            const classSubject = recordFrom(paper.classSubject)
            const subject = recordFrom(classSubject.subject)
            const schoolClass = recordFrom(classSubject.schoolClass)
            const marks = Array.isArray(paper.marks) ? paper.marks : []
            return (
              <details key={item.id} className="rounded-xl border border-[#edf0e9] p-3">
                <summary className="cursor-pointer list-none text-xs font-semibold text-[#35463a]">
                  {String(paper.title ?? 'Exam paper')} · {String(subject.name ?? 'Subject')} · {String(schoolClass.name ?? 'Class')}
                  <span className="ml-2 font-normal text-[#89948a]">{displayDate(paper.examDate)} · {marks.length} marked · total {String(paper.maxMarks ?? 0)}</span>
                </summary>
                {marks.length === 0 ? <p className="mt-3 text-[11px] text-[#879186]">No marks entered.</p> : (
                  <div className="mt-3 divide-y divide-[#edf0e9]">
                    {marks.map((entry) => {
                      const mark = recordFrom(entry)
                      const enrollment = recordFrom(mark.enrollment)
                      const student = recordFrom(enrollment.student)
                      return (
                        <div key={entry.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                          <span className="min-w-0 truncate text-[#67756a]">{String(recordFrom(student.user).fullName ?? 'Student')}</span>
                          <span className="shrink-0 font-semibold text-[#4e714d]">{String(mark.marksObtained ?? 0)} / {String(paper.maxMarks ?? 0)}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </details>
            )
          })}
        </div>
      </Panel>
    </div>
  )
}

export function PapersPage({ role }: { role: UserRole }) {
  const { data: user } = useCurrentUserQuery()
  return (
    <>
      <PageHeading
        eyebrow="Exams & assessment"
        title={role === 'Administrator' ? 'Papers & school results' : role === 'Teacher' ? 'Papers & marks' : role === 'Parent' ? 'Exam results' : 'My exam papers'}
        description={pageDescriptions.papers}
      />
      {role === 'Teacher'
        ? <><PaperManagementWorkspace role={role} /><SchoolPaperResults role={role} /></>
        : role === 'Administrator'
          ? <><PaperManagementWorkspace role={role} /><SchoolPaperResults role={role} /></>
          : <LearnerPaperResults user={user} />}
    </>
  )
}
