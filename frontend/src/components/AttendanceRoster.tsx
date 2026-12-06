import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendQueryQuery } from '../store/api'
import { MaterialIcon } from './MaterialIcon'
import { Panel } from './Panel'

export function AttendanceRoster({ query = '' }: { query?: string }) {
  const { data: classSubjectsData, error: classError, isLoading: classLoading } =
    useBackendQueryQuery({ path: '/teachers/me/classes' })
  const classSubjects = useMemo(() => rowsFrom(classSubjectsData), [classSubjectsData])
  const classSubject = recordFrom(classSubjects[0])
  const schoolClass = recordFrom(classSubject.schoolClass)
  const classId = schoolClass.id
  const classSubjectId = classSubject.id
  const { data: rosterData, error: rosterError, isLoading: rosterLoading } =
    useBackendQueryQuery(
      { path: `/classes/${String(classId)}/students` },
      { skip: typeof classId !== 'string' },
    )
  const roster = useMemo(() => rowsFrom(rosterData), [rosterData])
  const { data: attendanceData, error: attendanceError, isLoading: attendanceLoading } =
    useBackendQueryQuery(
      { path: '/attendance', params: { classSubjectId: typeof classSubjectId === 'string' ? classSubjectId : undefined, date: new Date().toISOString().slice(0, 10) } },
      { skip: typeof classSubjectId !== 'string' },
    )
  const attendance = useMemo(() => rowsFrom(attendanceData), [attendanceData])
  const statuses = new Map(attendance.map((item) => {
    const row = recordFrom(item)
    const enrollment = recordFrom(row.enrollment)
    return [String(enrollment.id ?? row.enrollmentId), String(row.status ?? '')]
  }))
  const students = roster.filter((item) => {
    const enrollment = recordFrom(item)
    const student = recordFrom(enrollment.student)
    const user = recordFrom(student.user)
    return `${user.fullName ?? ''} ${student.admissionNumber ?? ''}`.toLowerCase().includes(query.toLowerCase())
  })
  const presentCount = attendance.filter((item) => recordFrom(item).status === 'present').length
  const loading = classLoading || rosterLoading || attendanceLoading
  const error = classError ?? rosterError ?? attendanceError

  return (
    <Panel
      title="Class attendance"
      subtitle={`${presentCount} of ${attendance.length} attendance records marked present · Today`}
      action={
        <span className="flex items-center gap-1.5 rounded-full bg-[#edf4e9] px-2.5 py-1 text-[10px] font-semibold text-[#4e714d]">
          <span className="size-1.5 rounded-full bg-[#74a56e]" />Backend records
        </span>
      }
    >
      {loading && <p className="py-6 text-center text-xs text-[#879186]">Loading class attendance…</p>}
      {error && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {!loading && !error && !classSubjects.length && <p className="py-6 text-center text-xs text-[#879186]">No classes are assigned to this teacher.</p>}
      <div className="divide-y divide-[#edf0e9]">
        {!loading && students.map((item) => {
          const enrollment = recordFrom(item)
          const student = recordFrom(enrollment.student)
          const user = recordFrom(student.user)
          const name = String(user.fullName ?? 'Unnamed student')
          const status = statuses.get(String(enrollment.id)) ?? 'unmarked'
          return (
            <div key={String(enrollment.id)} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="avatar !size-9 !border-0 bg-[#d8e2f3] text-[11px]">{name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-[#35463a]">{name}</span>
                <span className="mt-0.5 block text-[10px] text-[#909a90]">{String(schoolClass.name ?? 'Class')}</span>
              </span>
              <span className={`flex min-w-[94px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-semibold ${status === 'present' ? 'bg-[#edf4e9] text-[#4e714d]' : status === 'unmarked' ? 'bg-[#f2f4ef] text-[#7b867d]' : 'bg-[#fbefe5] text-[#b66a48]'}`}>
                <MaterialIcon className="text-[15px]">{status === 'present' ? 'check_circle' : status === 'unmarked' ? 'schedule' : 'cancel'}</MaterialIcon>
                {status === 'unmarked' ? 'Unmarked' : status}
              </span>
            </div>
          )
        })}
        {!loading && !error && classSubjects.length > 0 && students.length === 0 && (
          <p className="py-7 text-center text-xs text-[#879186]">No students match your search.</p>
        )}
      </div>
    </Panel>
  )
}
