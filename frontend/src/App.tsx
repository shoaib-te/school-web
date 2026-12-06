import { useEffect, useState, type ReactNode } from 'react'
import { MotionConfig, motion } from 'framer-motion'
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router-dom'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { LoadingPage } from './components/LoadingPage'
import type { PageId, UserRole } from './types/school'
import { AnnouncementsPage } from './pages/AnnouncementsPage'
import { AssignmentsPage } from './pages/AssignmentsPage'
import { AttendancePage } from './pages/AttendancePage'
import { ClassesPage } from './pages/ClassesPage'
import { FeesPage } from './pages/FeesPage'
import { EmailBroadcastPage } from './pages/EmailBroadcastPage'
import { GradesPage } from './pages/GradesPage'
import { PapersPage } from './pages/PapersPage'
import { MessagesPage } from './pages/MessagesPage'
import { OverviewPage } from './pages/OverviewPage'
import { SchedulePage } from './pages/SchedulePage'
import { SettingsPage } from './pages/SettingsPage'
import { StaffPage } from './pages/StaffPage'
import { StudentsPage } from './pages/StudentsPage'
import { PublicWebsite } from './pages/PublicWebsite'
import { SignInPage } from './pages/SignInPage'
import { SignUpPage } from './pages/SignUpPage'
import { BackendRecordsPage } from './pages/BackendRecordsPage'
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPages'
import { useAppDispatch, useAppSelector } from './store/hooks'
import { schoolApi, useCurrentUserQuery } from './store/api'
import { setToken, setUser } from './store/authSlice'

const roleByApiRole = {
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
} as const

interface PortalContext {
  role: UserRole
  search: string
  onNavigate: (page: PageId) => void
}

function PortalLayout({
  role,
  userName,
  onSignOut,
  sidebarOpen,
  setSidebarOpen,
  search,
  setSearch,
  onNavigate,
}: PortalContext & {
  userName: string
  onSignOut: () => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  setSearch: (value: string) => void
}) {
  const location = useLocation()
  const portalContext = { role, search, onNavigate }

  useEffect(() => {
    document.title = 'Little Oak School Portal'
  }, [])

  return (
    <div className="flex min-h-screen bg-[#f7f8f5] text-[#26372c]">
      <Sidebar
        role={role}
        userName={userName}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="min-w-0 flex-1">
        <Topbar
          role={role}
          userName={userName}
          onSignOut={onSignOut}
          onMenuOpen={() => setSidebarOpen(true)}
          onSearch={setSearch}
        />
        <main>
          <motion.div
            key={location.pathname}
            className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Outlet context={portalContext} />
            <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-[#e7eae2] pt-4 text-[10px] text-[#8a958b] sm:flex-row">
              <span>© {new Date().getFullYear()} Little Oak School</span>
              <span>School records are loaded from the backend</span>
            </footer>
          </motion.div>
        </main>
      </div>
    </div>
  )
}

function RoutedPage({
  render,
}: {
  render: (context: PortalContext) => ReactNode
}) {
  const context = useOutletContext<PortalContext>()

  return <>{render(context)}</>
}

function PortalRoutes({
  role,
  userName,
  onSignOut,
  sidebarOpen,
  setSidebarOpen,
  search,
  setSearch,
}: {
  role: UserRole
  userName: string
  onSignOut: () => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  search: string
  setSearch: (value: string) => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const navigateToPage = (page: PageId) => {
    setSearch('')
    navigate(`/${page}`)
  }

  useEffect(() => {
    setSearch('')
  }, [location.pathname, setSearch])

  const layoutProps = {
    role,
    userName,
    onSignOut,
    sidebarOpen,
    setSidebarOpen,
    search,
    setSearch,
    onNavigate: navigateToPage,
  }

  return (
    <Routes>
      <Route element={<PortalLayout {...layoutProps} />}>
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route
          path="/overview"
          element={
            <RoutedPage
              render={({ role: currentRole, search: query, onNavigate }) => (
                <OverviewPage
                  role={currentRole}
                  search={query}
                  onNavigate={onNavigate}
                />
              )}
            />
          }
        />
        <Route
          path="/students"
          element={
            <RoutedPage
              render={({ role: currentRole, search: query }) => (
                <StudentsPage role={currentRole} search={query} />
              )}
            />
          }
        />
        <Route path="/staff" element={<RoutedPage render={() => <StaffPage />} />} />
        <Route path="/classes" element={<RoutedPage render={({ role: currentRole }) => <ClassesPage role={currentRole} />} />} />
        <Route path="/attendance" element={<RoutedPage render={({ role: currentRole }) => <AttendancePage role={currentRole} />} />} />
        <Route path="/assignments" element={<RoutedPage render={({ role: currentRole }) => <AssignmentsPage role={currentRole} />} />} />
        <Route path="/grades" element={<RoutedPage render={({ role: currentRole }) => <GradesPage role={currentRole} />} />} />
        <Route path="/papers" element={<RoutedPage render={({ role: currentRole }) => <PapersPage role={currentRole} />} />} />
        <Route path="/schedule" element={<RoutedPage render={({ role: currentRole }) => <SchedulePage role={currentRole} />} />} />
        <Route path="/messages" element={<RoutedPage render={({ role: currentRole }) => <MessagesPage role={currentRole} />} />} />
        <Route path="/announcements" element={<RoutedPage render={({ role: currentRole }) => <AnnouncementsPage role={currentRole} />} />} />
        <Route path="/fees" element={<RoutedPage render={({ role: currentRole }) => <FeesPage role={currentRole} />} />} />
        <Route path="/manage" element={<RoutedPage render={({ role: currentRole }) => <BackendRecordsPage role={currentRole} />} />} />
        <Route
          path="/email"
          element={
            <RoutedPage
              render={({ role: currentRole }) => currentRole === 'Administrator'
                ? <EmailBroadcastPage />
                : <Navigate to="/overview" replace />}
            />
          }
        />
        <Route path="/settings" element={<RoutedPage render={() => <SettingsPage />} />} />
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Route>
    </Routes>
  )
}

function App() {
  const dispatch = useAppDispatch()
  const token = useAppSelector((state) => state.auth.token)
  const storedUser = useAppSelector((state) => state.auth.user)
  const currentUser = useCurrentUserQuery(undefined, { skip: !token })
  const user = currentUser.data ?? storedUser
  const role = user ? roleByApiRole[user.role] : 'Administrator'
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const onSignOut = () => {
    dispatch(setToken(null))
    dispatch(setUser(null))
    dispatch(schoolApi.util.resetApiState())
  }

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicWebsite />} />
          <Route
            path="/signin"
            element={<SignInPage />}
          />
          <Route
            path="/signup"
            element={<SignUpPage />}
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/*"
            element={
              !token ? (
                <Navigate to="/signin" replace />
              ) : currentUser.isFetching ? (
                <LoadingPage message="Checking your school account and preparing your dashboard" />
              ) : currentUser.error || !user ? (
                <Navigate to="/signin" replace />
              ) : (
                <PortalRoutes
                  role={role}
                  userName={user.fullName ?? user.email}
                  onSignOut={onSignOut}
                  sidebarOpen={sidebarOpen}
                  setSidebarOpen={setSidebarOpen}
                  search={search}
                  setSearch={setSearch}
                />
              )
            }
          />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  )
}

export default App
