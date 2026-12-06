import type { ReactNode } from 'react'
import { MaterialIcon } from './MaterialIcon'

interface PageHeadingProps {
  eyebrow?: string
  title: string
  description: string
  action?: ReactNode
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: PageHeadingProps) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {eyebrow && (
          <p className="text-[10px] font-bold tracking-[.16em] text-[#79867a] uppercase">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-1 font-display text-[27px] font-semibold tracking-[-.04em] text-[#253e36] sm:text-[32px]">
          {title}
        </h2>
        <p className="mt-1.5 max-w-[620px] text-xs leading-5 text-[#7c887e] sm:text-[13px]">
          {description}
        </p>
      </div>
      {action ?? (
        <span className="flex w-fit items-center gap-2 rounded-xl border border-[#e6e9e1] bg-white px-3 py-2 text-[11px] font-medium text-[#657367]">
          <MaterialIcon className="text-[17px]">calendar_today</MaterialIcon>
          {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </span>
      )}
    </div>
  )
}
