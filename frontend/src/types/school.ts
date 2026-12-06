export type UserRole = 'Administrator' | 'Teacher' | 'Student' | 'Parent'

export type PageId =
  | 'overview'
  | 'students'
  | 'staff'
  | 'classes'
  | 'attendance'
  | 'assignments'
  | 'grades'
  | 'papers'
  | 'schedule'
  | 'messages'
  | 'announcements'
  | 'fees'
  | 'manage'
  | 'email'
  | 'settings'

export interface NavigationItem {
  id: PageId
  label: string
  icon: string
}

export interface SchoolStat {
  label: string
  value: string
  change: string
  icon: string
  tone: 'green' | 'orange' | 'blue' | 'purple'
}

export interface StudentRecord {
  id: string
  name: string
  initials: string
  grade: string
  email: string
  attendance: number | null
  status: string
  color: string
}

export interface ScheduleItem {
  time: string
  subject: string
  room: string
  teacher: string
  color: string
}

export interface Assignment {
  title: string
  subject: string
  due: string
  status: 'In progress' | 'To do' | 'Submitted' | 'Grading'
}
