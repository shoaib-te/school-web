export function ScheduleList({ compact = false }: { compact?: boolean }) {
  return <p className="py-6 text-center text-xs text-[#879186]">
    {compact
      ? 'No timetable is available from the backend yet.'
      : 'Timetable events are not configured in the backend yet.'}
  </p>
}
