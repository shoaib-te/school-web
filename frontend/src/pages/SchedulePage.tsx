import type { UserRole } from '../types/school'
import { Panel, ScheduleList } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { pageDescriptions } from './pageDescriptions'

export function SchedulePage({ role }: { role: UserRole }) {
  const isParent = role === 'Parent'
  return (
    <>
      <PageHeading
        eyebrow="School timetable"
        title={isParent ? 'School calendar' : 'My schedule'}
        description={pageDescriptions.schedule}
      />
      <Panel
        title={isParent ? 'School schedule' : 'Class schedule'}
        subtitle="Timetable records from the school backend"
      >
        <ScheduleList />
      </Panel>
      <p className="mt-3 text-xs text-[#879186]">
        Schedule and calendar events are not currently supported by the backend. No sample events are shown.
      </p>
    </>
  )
}
