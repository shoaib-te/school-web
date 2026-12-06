import { useMemo, useState } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendQueryQuery, useCurrentUserQuery } from '../store/api'
import { Panel } from './Panel'

export function AttendanceChart() {
  const [period, setPeriod] = useState<'Week' | 'Month'>('Week')
  const { data: user } = useCurrentUserQuery()
  const studentId = user?.role === 'student' ? user.studentAccount?.id : undefined
  const { data: childrenData } = useBackendQueryQuery(
    { path: '/parents/me/children' },
    { skip: user?.role !== 'parent' },
  )
  const child = recordFrom(rowsFrom(childrenData)[0]).student
  const childId = recordFrom(child).id
  const targetStudentId = studentId ?? (typeof childId === 'string' ? childId : undefined)
  const path = targetStudentId ? `/students/${targetStudentId}/attendance` : '/attendance'
  const { data, error, isLoading } = useBackendQueryQuery(
    { path },
    { skip: user?.role === 'parent' && !targetStudentId },
  )
  const attendance = useMemo(() => rowsFrom(data), [data])
  const values = useMemo(() => {
    const days = period === 'Week' ? 7 : 30
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - days + 1)
    const counts = new Map<string, { present: number; total: number }>()
    for (const record of attendance) {
      const item = recordFrom(record)
      const date = typeof item.attendanceDate === 'string' ? new Date(item.attendanceDate) : null
      if (!date || Number.isNaN(date.getTime()) || date < start) continue
      const key = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      const count = counts.get(key) ?? { present: 0, total: 0 }
      count.total += 1
      if (item.status === 'present') count.present += 1
      counts.set(key, count)
    }
    return [...counts].slice(-7).map(([day, count]) => ({
      day,
      rate: Math.round(count.present / count.total * 100),
    }))
  }, [attendance, period])
  const average = values.length
    ? Math.round(values.reduce((sum, item) => sum + item.rate, 0) / values.length)
    : null

  return (
    <Panel
      title="Attendance overview"
      subtitle="Calculated from recorded attendance"
      action={
        <div className="flex rounded-lg bg-[#f2f4ef] p-1">
          {(['Week', 'Month'] as const).map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => setPeriod(item)}
              aria-pressed={period === item}
              className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                period === item ? 'bg-white text-[#314b39] shadow-sm' : 'text-[#879186]'
              }`}
            >{item}</button>
          ))}
        </div>
      }
    >
      {isLoading && <p className="py-8 text-center text-xs text-[#879186]">Loading attendance…</p>}
      {error && <p role="alert" className="py-6 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {!isLoading && !error && values.length > 0 && (
        <>
          <div className="flex h-[190px] items-end justify-between gap-3 border-b border-[#edf0e9] px-1">
            {values.map((item) => (
              <div key={item.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[10px] font-semibold text-[#526b53]">{item.rate}%</span>
                <div className="flex h-[130px] w-full items-end overflow-hidden rounded-t-lg bg-[#f3f5f0]">
                  <div className="w-full rounded-t-lg bg-[#a7bd97]" style={{ height: `${item.rate}%` }} />
                </div>
                <span className="pb-2 text-[10px] text-[#889287]">{item.day}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-2 text-[#788479]"><span className="size-2 rounded-full bg-[#a7bd97]" />Present</span>
            <span className="font-semibold text-[#405744]">Average {average}%</span>
          </div>
        </>
      )}
      {!isLoading && !error && values.length === 0 && (
        <p className="py-8 text-center text-xs text-[#879186]">No attendance records are available for this period.</p>
      )}
    </Panel>
  )
}
