import type { UserRole } from '../types/school'
import { AttendanceChart, AttendanceRoster } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { BiometricAttendance } from '../components/BiometricAttendance'
import { pageDescriptions } from './pageDescriptions'

export function AttendancePage({ role }: { role: UserRole }) {
  return (
    <>
      <PageHeading
        eyebrow="Every school day counts"
        title="Attendance"
        description={pageDescriptions.attendance}
      />
      {(role === 'Teacher' || role === 'Student') && (
        <div className="mb-4">
          <BiometricAttendance />
        </div>
      )}
      {role === 'Teacher' ? <AttendanceRoster /> : <AttendanceChart />}
    </>
  )
}
