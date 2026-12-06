import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, formatPKR, recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendQueryQuery, useCurrentUserQuery } from '../store/api'
import { Panel } from './Panel'

export function FeePanel({ studentIdOverride }: { studentIdOverride?: string } = {}) {
  const { data: user } = useCurrentUserQuery()
  const accountStudentId = user?.role === 'student' ? user.studentAccount?.id : undefined
  const { data: childrenData } = useBackendQueryQuery(
    { path: '/parents/me/children' },
    { skip: user?.role !== 'parent' },
  )
  const children = useMemo(() => rowsFrom(childrenData), [childrenData])
  const child = recordFrom(recordFrom(children[0]).student)
  const studentId = studentIdOverride ?? accountStudentId ?? (typeof child.id === 'string' ? child.id : undefined)
  const { data, error, isLoading } = useBackendQueryQuery(
    { path: `/fees/students/${String(studentId)}` },
    { skip: !studentId },
  )
  const fees = recordFrom(data)
  const assessments = Array.isArray(fees.assessments) ? fees.assessments : []
  const summary = recordFrom(fees.summary)
  const due = Number(summary.balance ?? 0)
  const nextAssessment = assessments.map(recordFrom).find((item) => item.status !== 'paid')
  const feeType = recordFrom(recordFrom(nextAssessment).feeType)

  return (
    <Panel title="Fees & payments" subtitle="Live account balance">
      {isLoading && <p className="py-6 text-center text-xs text-[#879186]">Loading fees…</p>}
      {error && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {!isLoading && !error && !studentId && <p className="py-6 text-center text-xs text-[#879186]">No linked student account was found.</p>}
      {!isLoading && !error && studentId && (
        <div className="rounded-xl border border-[#eff0eb] bg-[#fafbf8] p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#35463a]">{String(feeType.name ?? 'Fee balance')}</p>
              <p className="mt-1 text-[10px] text-[#849084]">
                {nextAssessment ? `Due ${displayDate(recordFrom(nextAssessment).dueDate)}` : 'No unpaid assessments'}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${due > 0 ? 'bg-[#fbefe5] text-[#b66a48]' : 'bg-[#edf4e9] text-[#4e714d]'}`}>
              {due > 0 ? 'Balance due' : 'Paid'}
            </span>
          </div>
          <div className="mt-5">
            <p className="text-[10px] text-[#849084]">Outstanding balance</p>
            <p className="mt-1 font-display text-3xl font-semibold tracking-[-.04em] text-[#253e36]">
              {formatPKR(due)}
            </p>
          </div>
        </div>
      )}
    </Panel>
  )
}
