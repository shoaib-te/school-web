import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { useListStudentsQuery } from '../store/api'
import { StatusPill } from './StatusPill'
import type { StudentRecord } from '../types/school'

export function StudentTable({
  query = '',
  limit,
  showEmail = false,
  records = [],
}: {
  query?: string
  limit?: number
  showEmail?: boolean
  records?: StudentRecord[]
}) {
  const { data: response, error, isLoading } = useListStudentsQuery(
    { page: 1, limit: 100 },
    { skip: records.length > 0 },
  )
  const liveRecords = useMemo(() => (response?.data ?? []).map((student) => {
    const user = typeof student.user === 'object' && student.user !== null
      ? student.user as { fullName?: string | null; email?: string }
      : {}
    const name = String(user.fullName ?? 'Unnamed student')
    return {
      id: String(student.id),
      name,
      email: String(user.email ?? ''),
      grade: String(student.admissionNumber ?? 'Class unassigned'),
      attendance: typeof student.attendance === 'number' ? student.attendance : null,
      status: 'Record',
      initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
      color: 'bg-[#d8e2f3]',
    }
  }), [response])
  const filteredStudents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const source = records.length > 0 ? records : liveRecords
    const results = source.filter((student) =>
      `${student.name} ${student.grade} ${student.id} ${student.email}`
        .toLowerCase()
        .includes(normalizedQuery),
    )
    return limit ? results.slice(0, limit) : results
  }, [limit, query, records, liveRecords])

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[610px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[#edf0e9] text-[10px] font-semibold tracking-[.09em] text-[#849084] uppercase">
            <th scope="col" className="pb-3 font-semibold">
              Student
            </th>
            <th scope="col" className="pb-3 font-semibold">
              Class
            </th>
            {showEmail && (
              <th scope="col" className="pb-3 font-semibold">
                Email
              </th>
            )}
            <th scope="col" className="pb-3 font-semibold">
              Attendance
            </th>
            <th scope="col" className="pb-3 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#f0f1ec]">
          {isLoading && <tr><td colSpan={showEmail ? 5 : 4} className="py-6 text-center text-xs text-[#879186]">Loading students…</td></tr>}
          {error && <tr><td colSpan={showEmail ? 5 : 4} role="alert" className="py-6 text-center text-xs text-red-700">{getApiErrorMessage(error)}</td></tr>}
          {filteredStudents.map((student) => (
            <tr key={student.id} className="text-xs">
              <td className="py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`avatar !size-8 !border-0 text-[11px] ${student.color}`}
                  >
                    {student.initials}
                  </span>
                  <span>
                    <span className="block font-semibold text-[#35463a]">
                      {student.name}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[#929b92]">
                      {student.id}
                    </span>
                  </span>
                </div>
              </td>
              <td className="py-3 text-[#788479]">{student.grade}</td>
              {showEmail && (
                <td className="py-3 text-[#788479]">{student.email}</td>
              )}
              <td className="py-3">
                <span className="font-semibold text-[#526b53]">
                  {student.attendance === null ? '—' : `${student.attendance}%`}
                </span>
              </td>
              <td className="py-3">
                <StatusPill status={student.status} />
              </td>
            </tr>
          ))}
          {!isLoading && !error && filteredStudents.length === 0 && (
            <tr>
              <td
                colSpan={showEmail ? 5 : 4}
                className="py-9 text-center text-xs text-[#879186]"
              >
                No students match your search.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
