import { useMemo, useState } from 'react'
import type { UserRole } from '../types/school'
import { ProgressList } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { pageDescriptions } from './pageDescriptions'
import { recordFrom, rowsFrom } from '../lib/backendData'
import { getApiErrorMessage } from '../lib/api'
import { useBackendQueryQuery } from '../store/api'

function ParentGrades() {
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const { data, error, isLoading } = useBackendQueryQuery({ path: '/parents/me/children' })
  const children = useMemo(() => rowsFrom(data), [data])
  const firstStudent = recordFrom(recordFrom(children[0]).student)
  const studentId = selectedStudentId || (typeof firstStudent.id === 'string' ? firstStudent.id : '')

  return (
    <div className="space-y-4">
      {children.length > 1 && (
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
      {isLoading && <p className="py-4 text-xs text-[#879186]">Loading linked students…</p>}
      {error && <p role="alert" className="py-3 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {!isLoading && !error && !studentId && (
        <p className="py-4 text-xs text-[#879186]">No linked student account was found.</p>
      )}
      {studentId && !error && <ProgressList key={studentId} studentIdOverride={studentId} />}
    </div>
  )
}

export function GradesPage({ role }: { role: UserRole }) {
  return (
    <>
      <PageHeading
        eyebrow="Learning & growth"
        title={role === 'Parent' ? 'Progress & grades' : 'My grades'}
        description={pageDescriptions.grades}
      />
      {role === 'Parent' ? <ParentGrades /> : <ProgressList />}
    </>
  )
}
