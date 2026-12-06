import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendQueryQuery } from '../store/api'
import { MaterialIcon } from './MaterialIcon'

export function AssignmentList({
  interactive = false,
}: {
  interactive?: boolean
}) {
  const { data, error, isLoading } = useBackendQueryQuery({ path: '/assignments' })
  const assignments = useMemo(() => rowsFrom(data), [data])

  return (
    <div className="divide-y divide-[#edf0e9]">
      {isLoading && <p className="py-6 text-center text-xs text-[#879186]">Loading assignments…</p>}
      {error && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {assignments.map((record) => {
        const assignment = recordFrom(record)
        const classSubject = recordFrom(assignment.classSubject)
        const subject = recordFrom(classSubject.subject)
        return (
          <div
            key={record.id}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f2f4ef] text-[#607462]">
              <MaterialIcon className="text-[19px]">description</MaterialIcon>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-[#35463a]">
                {String(assignment.title ?? 'Untitled assignment')}
              </span>
              <span className="mt-1 block text-[10px] text-[#89948a]">
                {String(subject.name ?? 'Subject')} · Due {displayDate(assignment.dueAt)}
              </span>
            </span>
            {interactive && <span className="w-fit rounded-full bg-[#f2f4ef] px-2.5 py-1 text-[10px] font-semibold text-[#657566]">Submission status unavailable</span>}
            {!interactive && <span className="w-fit rounded-full bg-[#edf4e9] px-2.5 py-1 text-[10px] font-semibold text-[#4e714d]">Scheduled</span>}
          </div>
        )
      })}
      {!isLoading && !error && assignments.length === 0 && <p className="py-6 text-center text-xs text-[#879186]">No assignments are available.</p>}
    </div>
  )
}
