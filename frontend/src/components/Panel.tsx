

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { fadeUp } from '../lib/motion'

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <motion.section
      initial="hidden"
      animate="visible"
      variants={fadeUp}
      className={`min-w-0 rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5 ${className}`}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-[18px] font-semibold tracking-[-.025em] text-[#253e36]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-[11px] text-[#839084]">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  )
}
