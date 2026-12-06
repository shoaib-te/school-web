import { MaterialIcon } from './MaterialIcon'

export function PageAction({
  icon,
  label,
  onClick,
}: {
  icon: string
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#314b39] px-3.5 py-2.5 text-[11px] font-semibold text-white transition hover:bg-[#47664e]"
    >
      <MaterialIcon className="text-[17px]">{icon}</MaterialIcon>
      {label}
    </button>
  )
}
