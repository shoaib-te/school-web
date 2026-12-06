import type { UserRole } from '../types/school'
import { AnnouncementList } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { pageDescriptions } from './pageDescriptions'

export function AnnouncementsPage({ role }: { role: UserRole }) {
  return (
    <>
      <PageHeading
        eyebrow="Little Oak community"
        title="Announcements"
        description={pageDescriptions.announcements}
      />
      <AnnouncementList canPublish={role === 'Administrator' || role === 'Teacher'} />
    </>
  )
}
