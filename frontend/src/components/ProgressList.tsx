import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, recordFrom, rowsFrom } from '../lib/backendData'
import { useCurrentUserQuery, useBackendQueryQuery } from '../store/api'
import { Panel } from './Panel'

export function ProgressList({ studentIdOverride }: { studentIdOverride?: string } = {}) {
  const { data: user } = useCurrentUserQuery()
  const studentId = user?.role === 'student' ? user.studentAccount?.id : undefined
  const { data: childrenData } = useBackendQueryQuery(
    { path: '/parents/me/children' },
    { skip: user?.role !== 'parent' },
  )
  const children = useMemo(() => rowsFrom(childrenData), [childrenData])
  const firstChild = recordFrom(children[0]).student
  const parentStudentId = recordFrom(firstChild).id
  const targetStudentId = studentIdOverride
    ?? studentId
    ?? (typeof parentStudentId === 'string' ? parentStudentId : undefined)
  const { data: gradesData, error, isLoading } = useBackendQueryQuery(
    { path: targetStudentId ? `/students/${targetStudentId}/grades` : '/grades' },
    { skip: !user || (user.role === 'parent' && !targetStudentId) },
  )
  const grades = useMemo(() => rowsFrom(gradesData), [gradesData])
  const subjects = useMemo(() => {
    const groups = new Map<string, { earned: number; possible: number }>()
    for (const grade of grades) {
      const assignment = recordFrom(grade.assignment)
      const classSubject = recordFrom(assignment.classSubject)
      const subject = recordFrom(classSubject.subject)
      const name = String(subject.name ?? assignment.title ?? 'Assignment')
      const group = groups.get(name) ?? { earned: 0, possible: 0 }
      group.earned += Number(grade.pointsEarned ?? 0)
      group.possible += Number(assignment.maxPoints ?? 0)
      groups.set(name, group)
    }
    return [...groups].map(([name, values]) => ({
      name,
      progress: values.possible ? Math.round(values.earned / values.possible * 100) : 0,
    }))
  }, [grades])

  return (
    <Panel title="Learning progress" subtitle="Calculated from recorded grades">
      {isLoading && <p className="py-6 text-center text-xs text-[#879186]">Loading grades…</p>}
      {error && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {!isLoading && !error && subjects.length === 0 && (
        <p className="py-6 text-center text-xs text-[#879186]">No grades have been recorded yet.</p>
      )}
      <div className="space-y-5">
        {subjects.map((subject) => (
          <div key={subject.name}>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#536357]">{subject.name}</span>
              <span className="font-display text-sm font-semibold text-[#344b38]">{subject.progress}%</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-[#f0f2ed]"
              role="progressbar"
              aria-label={`${subject.name} average`}
              aria-valuenow={subject.progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-[#809d75]" style={{ width: `${subject.progress}%` }} />
            </div>
          </div>
        ))}
      </div>
      {!isLoading && !error && grades.length > 0 && (
        <div className="mt-6 border-t border-[#edf0e9] pt-4">
          <h3 className="mb-2 text-xs font-semibold text-[#35463a]">Assignment results</h3>
          <div className="divide-y divide-[#edf0e9]">
            {grades.map((grade) => {
              const row = recordFrom(grade)
              const assignment = recordFrom(row.assignment)
              const classSubject = recordFrom(assignment.classSubject)
              const subject = recordFrom(classSubject.subject)
              return (
                <article key={grade.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-[#35463a]">
                        {String(assignment.title ?? 'Assignment')}
                      </span>
                      <span className="mt-1 block text-[10px] text-[#89948a]">
                        {String(subject.name ?? 'Subject')} · Graded {displayDate(row.gradedAt)}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#edf4e9] px-2.5 py-1 text-[10px] font-semibold text-[#4e714d]">
                      {String(row.pointsEarned ?? 0)} / {String(assignment.maxPoints ?? 0)}
                    </span>
                  </div>
                  {typeof row.feedback === 'string' && row.feedback && (
                    <p className="mt-2 text-xs leading-5 text-[#67756a]">{row.feedback}</p>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      )}
    </Panel>
  )
}
