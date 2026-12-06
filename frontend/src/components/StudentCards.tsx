import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { useListStudentsQuery } from '../store/api'
import { StatusPill } from './StatusPill'

export function StudentCards({ query = '' }: { query?: string }) {
  const { data, error, isLoading } = useListStudentsQuery({ page: 1, limit: 100 })
  const students = useMemo(() => (data?.data ?? []).map((student) => {
    const user = typeof student.user === 'object' && student.user !== null
      ? student.user as { fullName?: string | null }
      : {}
    const name = String(user.fullName ?? 'Unnamed student')
    return {
      id: String(student.id),
      name,
      admissionNumber: String(student.admissionNumber ?? 'No admission number'),
      initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    }
  }).filter((student) => `${student.name} ${student.admissionNumber} ${student.id}`.toLowerCase().includes(query.trim().toLowerCase())), [data, query])

  if (isLoading) return <p className="py-12 text-center text-sm text-[#879186]">Loading students…</p>
  if (error) return <p role="alert" className="py-12 text-center text-sm text-red-700">{getApiErrorMessage(error)}</p>

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {students.map((student) => (
        <article key={student.id} className="rounded-2xl border border-[#e9ebe4] bg-white p-4">
          <div className="flex items-start gap-3">
            <span className="avatar !size-10 !border-0 bg-[#d8e2f3] text-xs">{student.initials}</span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-semibold text-[#35463a]">{student.name}</h3>
              <p className="mt-1 text-[10px] text-[#89948a]">{student.admissionNumber}</p>
            </div>
            <StatusPill status="Record" />
          </div>
        </article>
      ))}
      {students.length === 0 && <p className="col-span-full py-12 text-center text-sm text-[#879186]">No students match your search.</p>}
    </div>
  )
}
