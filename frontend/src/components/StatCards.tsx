import { motion } from 'framer-motion'
import type { SchoolStat } from '../types/school'
import { MaterialIcon } from './MaterialIcon'
import { fadeUp, staggerIn } from '../lib/motion'

const toneStyles: Record<SchoolStat['tone'], string> = {
  green: 'bg-[#edf3e7] text-[#4c694e]',
  orange: 'bg-[#f9eee5] text-[#b66d4b]',
  blue: 'bg-[#eaf0f8] text-[#5573a2]',
  purple: 'bg-[#f1eaf3] text-[#82658b]',
}

export function StatCards({ stats }: { stats: SchoolStat[] }) {
  return (
    <motion.div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      initial="hidden"
      animate="visible"
      variants={staggerIn}
    >
      {stats.map((stat) => (
        <motion.article
          key={stat.label}
          variants={fadeUp}
          whileHover={{ y: -3, transition: { duration: 0.18 } }}
          className="rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#7a867c]">{stat.label}</p>
            <span
              className={`flex size-9 items-center justify-center rounded-xl ${toneStyles[stat.tone]}`}
            >
              <MaterialIcon className="text-[20px]">{stat.icon}</MaterialIcon>
            </span>
          </div>
          <p className="mt-4 font-display text-[32px] leading-none font-semibold tracking-[-.04em] text-[#253e36]">
            {stat.value}
          </p>
          <p className="mt-2 text-[11px] text-[#788479]">{stat.change}</p>
        </motion.article>
      ))}
    </motion.div>
  )
}
