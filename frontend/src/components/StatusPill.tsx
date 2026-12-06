export function StatusPill({ status }: { status: string }) {
  return (
    <span className="rounded-full bg-[#edf1f8] px-2.5 py-1 text-[10px] font-semibold text-[#5572a0]">
      {status}
    </span>
  )
}
