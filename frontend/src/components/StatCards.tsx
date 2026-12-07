import { motion } from 'framer-motion'
import type { SchoolStat } from '../types/school'
import { MaterialIcon } from './MaterialIcon'
import { fadeUp, staggerIn } from '../lib/motion'

const toneStyles: Record<SchoolStat['tone'], string> = {
  green: 'bg-[#dce5b9] text-[#202924]',
  orange: 'bg-[#f3a077] text-[#202924]',
  blue: 'bg-[#c7d8f3] text-[#202924]',
  purple: 'bg-[#dce5b9] text-[#202924]',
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
          className="rounded-2xl border border-[#e0e6d7] bg-white p-4 shadow-[0_8px_28px_rgba(37,62,54,.06)] sm:p-5"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#59625b]">{stat.label}</p>
            <span
              className={`flex size-9 items-center justify-center rounded-xl ${toneStyles[stat.tone]}`}
            >
              <MaterialIcon className="text-[20px]">{stat.icon}</MaterialIcon>
            </span>
          </div>
          <p className="mt-4 font-display text-[32px] leading-none font-semibold tracking-[-.04em] text-[#202924]">
            {stat.value}
          </p>
          <p className="mt-2 text-[11px] text-[#59625b]">{stat.change}</p>
        </motion.article>
      ))}
    </motion.div>
  )
}
