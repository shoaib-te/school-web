import type { PageId, UserRole } from '../types/school'
import {
  AnnouncementList,
  AssignmentList,
  AttendanceChart,
  AttendanceRoster,
  MessageList,
  Panel,
  ProgressList,
  ScheduleList,
  StudentTable,
} from '../components/DashboardWidgets'
import { MaterialIcon } from '../components/MaterialIcon'
import { PageHeading } from '../components/PageHeading'
import { StatCards } from '../components/StatCards'
import { getApiErrorMessage } from '../lib/api'
import { useDashboardQuery } from '../store/api'

export function OverviewPage({
  role,
  search,
  onNavigate,
}: {
  role: UserRole
  search: string
  onNavigate: (page: PageId) => void
}) {
  const { data: dashboard, error, isLoading } = useDashboardQuery()

  return (
    <>
      <PageHeading
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        title={`${role} overview`}
        description="Live school records and updates."
      />

      {isLoading && <p className="mt-4 text-xs text-[#879186]">Loading your dashboard…</p>}
      {error && <p role="alert" className="mt-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {dashboard && <div className="mt-4"><StatCards stats={dashboard.stats} /></div>}

      {role === 'Administrator' && (
        <>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_.9fr]">
            <AttendanceChart />
            <Panel title="Quick actions" subtitle="Manage live school records">
              <div className="grid gap-2">
                <button type="button" onClick={() => onNavigate('students')} className="flex items-center gap-2 rounded-lg border border-[#e9ebe4] px-3 py-2.5 text-left text-xs font-semibold text-[#56675a] hover:bg-[#f7f8f4]">
                  <MaterialIcon className="text-[17px]">person_add</MaterialIcon>Student directory
                </button>
                <button type="button" onClick={() => onNavigate('announcements')} className="flex items-center gap-2 rounded-lg border border-[#e9ebe4] px-3 py-2.5 text-left text-xs font-semibold text-[#56675a] hover:bg-[#f7f8f4]">
                  <MaterialIcon className="text-[17px]">campaign</MaterialIcon>Post an announcement
                </button>
              </div>
            </Panel>
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_.8fr]">
            <Panel title="Students" subtitle="Records loaded from the school database" action={<button type="button" onClick={() => onNavigate('students')} className="text-[10px] font-semibold text-[#526b53] hover:underline">View all</button>}>
              <StudentTable query={search} limit={4} />
            </Panel>
            <AnnouncementList limit={2} canPublish />
          </div>
        </>
      )}

      {role === 'Teacher' && (
        <>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Panel title="Today's schedule" subtitle="Timetable data, when configured" action={<button type="button" onClick={() => onNavigate('schedule')} className="text-[10px] font-semibold text-[#526b53] hover:underline">Full schedule</button>}>
              <ScheduleList compact />
            </Panel>
            <AttendanceRoster query={search} />
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Panel title="Assignments" subtitle="Assignments currently recorded by your school" action={<button type="button" onClick={() => onNavigate('assignments')} className="text-[10px] font-semibold text-[#526b53] hover:underline">View all</button>}>
              <AssignmentList />
            </Panel>
            <AnnouncementList limit={2} canPublish />
          </div>
        </>
      )}

      {role === 'Student' && (
        <>
          <div className="mt-4 grid gap-4 xl:grid-cols-[.92fr_1.08fr]">
            <Panel title="Today's schedule" subtitle="Timetable data, when configured" action={<button type="button" onClick={() => onNavigate('schedule')} className="text-[10px] font-semibold text-[#526b53] hover:underline">Full timetable</button>}>
              <ScheduleList compact />
            </Panel>
            <Panel title="Assignments" subtitle="Records currently available from the backend" action={<button type="button" onClick={() => onNavigate('assignments')} className="text-[10px] font-semibold text-[#526b53] hover:underline">All assignments</button>}>
              <AssignmentList interactive />
            </Panel>
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <ProgressList />
            <AnnouncementList limit={2} />
          </div>
        </>
      )}

      {role === 'Parent' && (
        <>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <ProgressList />
            <Panel title="School schedule" subtitle="Timetable data, when configured" action={<button type="button" onClick={() => onNavigate('schedule')} className="text-[10px] font-semibold text-[#526b53] hover:underline">School calendar</button>}>
              <ScheduleList compact />
            </Panel>
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <MessageList />
            <AnnouncementList limit={2} />
          </div>
        </>
      )}
    </>
  )
}
