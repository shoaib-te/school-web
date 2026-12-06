import { AnimatePresence, motion } from 'framer-motion'
import { NavLink } from 'react-router-dom'
import { roleNavigation } from '../lib/schoolData'
import type { UserRole } from '../types/school'
import { MaterialIcon } from './MaterialIcon'
import { quickFade, staggerIn } from '../lib/motion'

interface SidebarProps {
  role: UserRole
  userName: string
  open: boolean
  onClose: () => void
}

export function Sidebar({
  role,
  userName,
  open,
  onClose,
}: SidebarProps) {
  const initials = userName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-30 bg-[#17251e]/35 lg:hidden"
            onClick={onClose}
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={quickFade}
          />
        )}
      </AnimatePresence>
      <motion.aside
        initial={false}
        animate={{ x: open ? 0 : -260 }}
        transition={{ type: 'spring', stiffness: 340, damping: 34 }}
        className="fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-[#20362d] text-white lg:sticky lg:top-0 lg:left-auto lg:z-auto lg:h-screen lg:self-start lg:!transform-none"
      >
        <div className="flex h-[78px] items-center gap-3 border-b border-white/10 px-6">
          <a href="/" className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-white" aria-label="Visit the Little Oak public website">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#f3a077] text-[#20362d]">
              <MaterialIcon>park</MaterialIcon>
            </span>
            <span>
              <span className="block font-display text-[21px] leading-none font-bold tracking-[-.05em]">
                little oak
              </span>
              <span className="mt-1.5 block text-[9px] font-bold tracking-[.2em] text-[#bdcbbd] uppercase">
                school portal
              </span>
            </span>
          </a>
          <button
            type="button"
            className="ml-auto flex size-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
            onClick={onClose}
          >
            <MaterialIcon>close</MaterialIcon>
          </button>
        </div>

        <div className="mx-4 mt-6 rounded-xl border border-white/10 bg-white/[.06] p-3">
          <p className="px-2 text-[10px] font-bold tracking-[.16em] text-[#aebeb0] uppercase">
            Signed in as
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="avatar !size-9 !border-0 bg-[#dce5b9] text-[#344a37]">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">{userName}</p>
              <p className="truncate text-[11px] text-[#b8c7bb]">
                {role}
              </p>
            </div>
          </div>
        </div>

        <nav
          className="mt-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4"
          aria-label={`${role} navigation`}
        >
          <p className="px-3 pb-2 text-[10px] font-bold tracking-[.17em] text-[#98ad9c] uppercase">
            Workspace
          </p>
          <motion.div
            className="space-y-1"
            key={role}
            initial="hidden"
            animate="visible"
            variants={staggerIn}
          >
            {roleNavigation[role].map((item) => (
              <motion.div
                key={item.id}
                variants={quickFade}
                whileHover={{ x: 3 }}
              >
                <NavLink
                  to={`/${item.id}`}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-[#dce5b9] text-[#20362d]'
                        : 'text-[#d1dcd3] hover:bg-white/[.08] hover:text-white'
                    }`
                  }
                >
                  <MaterialIcon className="text-[20px]">{item.icon}</MaterialIcon>
                  <span>{item.label}</span>
                  {item.id === 'messages' && (
                    <span className="ml-auto flex size-5 items-center justify-center rounded-full bg-[#f3a077] text-[10px] font-bold text-[#20362d]">
                      2
                    </span>
                  )}
                </NavLink>
              </motion.div>
            ))}
          </motion.div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2 text-[#bdcbbd]">
            <MaterialIcon className="text-[20px]">help</MaterialIcon>
            <div>
              <p className="text-xs font-semibold text-white">Need a hand?</p>
              <p className="mt-0.5 text-[11px]">Contact school support</p>
            </div>
          </div>
          <p className="mt-4 px-2 text-[10px] text-[#8fa194]">
            LITTLE OAK SCHOOL · 2026
          </p>
        </div>
      </motion.aside>
    </>
  )
}
