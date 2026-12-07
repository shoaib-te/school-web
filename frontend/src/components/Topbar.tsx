import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendQueryQuery } from '../store/api'
import type { UserRole } from '../types/school'
import { MaterialIcon } from './MaterialIcon'
import { Link } from 'react-router-dom'

interface TopbarProps {
  role: UserRole
  userName: string
  onSignOut: () => void
  onMenuOpen: () => void
  onSearch: (value: string) => void
}

export function Topbar({
  role,
  userName,
  onSignOut,
  onMenuOpen,
  onSearch,
}: TopbarProps) {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const { data: announcementData, error: announcementsError, isLoading: announcementsLoading } =
    useBackendQueryQuery({ path: '/announcements', params: { limit: 5 } })
  const announcements = rowsFrom(announcementData)
  const initials = userName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="sticky top-0 z-20 border-b border-[#e0e6d7] bg-[#faf8f2]/95 backdrop-blur">
      <div className="flex min-h-[78px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#e0e6d7] text-[#202924] lg:hidden"
            aria-label="Open navigation"
            onClick={onMenuOpen}
          >
            <MaterialIcon>menu</MaterialIcon>
          </button>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold tracking-[.16em] text-[#59625b] uppercase">
              Little Oak School
              <span className="mx-2 text-[#f3a077]">/</span>
              {role}
            </p>
            <h1 className="mt-1 truncate font-display text-xl font-semibold tracking-[-.035em] text-[#202924] sm:text-[22px]">
              Welcome, {userName}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[11px] font-semibold text-[#202924] transition hover:bg-[#dce5b9]"
          >
            <MaterialIcon className="text-[18px]">language</MaterialIcon>
            <span className="hidden sm:inline">Public website</span>
          </Link>
          <label className="hidden h-10 w-[230px] items-center gap-2 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[#59625b] md:flex">
            <MaterialIcon className="text-[19px]">search</MaterialIcon>
            <input
              type="search"
              aria-label="Search students and school records"
              placeholder="Search anything..."
              className="w-full bg-transparent text-xs text-[#202924] outline-none placeholder:text-[#69736a]"
              onChange={(event) => onSearch(event.target.value)}
            />
            <span className="rounded border border-[#e0e6d7] px-1.5 py-0.5 text-[10px]">
              /
            </span>
          </label>

          <div className="relative">
            <button
              type="button"
              className={`relative flex size-10 items-center justify-center rounded-xl border bg-white text-[#202924] transition hover:bg-[#dce5b9] ${
                notificationsOpen
                  ? 'border-[#f3a077] bg-[#dce5b9]'
                  : 'border-[#e0e6d7]'
              }`}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => {
                setNotificationsOpen((open) => !open)
                setRoleMenuOpen(false)
              }}
            >
              <MaterialIcon className="text-[20px]">notifications</MaterialIcon>
              {announcements.length > 0 && <span className="absolute top-2 right-2 size-2 rounded-full border border-white bg-[#253e36]" />}
            </button>
            <AnimatePresence>
              {notificationsOpen && (
                <motion.div
                  className="absolute top-12 right-0 z-30 w-[min(320px,calc(100vw-32px))] rounded-2xl border border-[#e0e6d7] bg-white p-4 shadow-[0_16px_40px_rgba(32,41,36,.12)]"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">
                      Notifications
                    </h2>
                    <button
                      type="button"
                      aria-label="Close notifications"
                      className="flex size-7 items-center justify-center rounded-full hover:bg-[#dce5b9]"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      <MaterialIcon className="text-[18px]">close</MaterialIcon>
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#e0e6d7]">
                    {announcementsLoading && <p className="py-3 text-xs text-[#788479]">Loading announcements…</p>}
                    {announcementsError && <p role="alert" className="py-3 text-xs text-red-700">{getApiErrorMessage(announcementsError)}</p>}
                    {announcements.map((announcement) => {
                      const item = recordFrom(announcement)
                      return (
                      <p
                        key={announcement.id}
                        className="py-3 text-xs leading-5 text-[#59625b]"
                      >
                        <span className="block font-semibold">{String(item.title ?? '')}</span>
                        <span className="mt-1 block text-[10px] text-[#89948a]">{displayDate(item.publishedAt)}</span>
                      </p>
                      )
                    })}
                    {!announcementsLoading && !announcementsError && announcements.length === 0 && <p className="py-3 text-xs text-[#788479]">No announcements available.</p>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <span className="hidden h-8 w-px bg-[#e0e6d7] sm:block" />
          <div className="relative">
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-xl p-1 text-left transition hover:bg-[#f4f6f0]"
              aria-haspopup="menu"
              aria-expanded={roleMenuOpen}
              onClick={() => {
                setRoleMenuOpen((open) => !open)
                setNotificationsOpen(false)
              }}
            >
              <span className="avatar !size-9 !border-0 bg-[#dce5b9] text-[#344a37]">
                {initials}
              </span>
              <span className="hidden lg:block">
                <span className="block text-xs font-semibold text-[#26372c]">
                  {userName}
                </span>
                <span className="mt-0.5 block text-[10px] text-[#7d897f]">
                  {role}
                </span>
              </span>
              <MaterialIcon className="hidden text-[18px] text-[#7d897f] sm:block">
                expand_more
              </MaterialIcon>
            </button>
            <AnimatePresence>
              {roleMenuOpen && (
                <motion.div
                  role="menu"
                  aria-label="Account options"
                  className="absolute top-12 right-0 z-30 w-56 rounded-2xl border border-[#e7e9e1] bg-white p-2 shadow-xl"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <p className="px-3 py-2 text-[10px] font-bold tracking-[.08em] text-[#7d897f]">
                    Signed in as {userName}
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRoleMenuOpen(false)
                      onSignOut()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#34483b] transition hover:bg-[#f5f6f2]"
                  >
                    <MaterialIcon className="text-[17px]">logout</MaterialIcon>
                    Sign out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  )
}
