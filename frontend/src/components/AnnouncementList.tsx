import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendMutationMutation, useBackendQueryQuery } from '../store/api'
import { MaterialIcon } from './MaterialIcon'
import { Panel } from './Panel'
import { quickFade } from '../lib/motion'

export function AnnouncementList({
  limit,
  canPublish = false,
}: {
  limit?: number
  canPublish?: boolean
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [mutation, mutationState] = useBackendMutationMutation()
  const { data, error, isLoading } = useBackendQueryQuery({ path: '/announcements' })
  const announcements = useMemo(() => rowsFrom(data), [data])

  const publishAnnouncement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const title = String(formData.get('title') ?? '').trim()
    const body = String(formData.get('text') ?? '').trim()
    if (!title || !body) return
    setFormError('')
    try {
      await mutation({ path: '/announcements', method: 'POST', body: { title, body, classIds: [] } }).unwrap()
      form.reset()
      setFormOpen(false)
    } catch (publishError) {
      setFormError(getApiErrorMessage(publishError))
    }
  }

  return (
    <Panel
      title="School announcements"
      subtitle="The latest from the Little Oak community"
      action={canPublish ? (
        <button
          type="button"
          className="flex items-center gap-1 rounded-lg border border-[#e8ebe3] px-2.5 py-1.5 text-[10px] font-semibold text-[#526b53] transition hover:bg-[#f5f7f1]"
          onClick={() => setFormOpen((open) => !open)}
        >
          <MaterialIcon className="text-[16px]">
            {formOpen ? 'close' : 'add'}
          </MaterialIcon>
          {formOpen ? 'Cancel' : 'New post'}
        </button>
      ) : undefined}
    >
      <AnimatePresence initial={false}>
        {canPublish && formOpen && (
          <motion.form
            key="announcement-form"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={quickFade}
            className="mb-4 rounded-xl border border-[#e8ebe3] bg-[#fafbf8] p-3"
            onSubmit={publishAnnouncement}
          >
          <label className="mb-2 block text-[10px] font-semibold text-[#57675a]">
            Announcement title
            <input
              name="title"
              required
              maxLength={80}
              className="mt-1 block w-full rounded-lg border border-[#e2e7dc] bg-white px-3 py-2 text-xs font-normal outline-none focus:border-[#9db18f]"
              placeholder="e.g. Sports day reminder"
            />
          </label>
          <label className="block text-[10px] font-semibold text-[#57675a]">
            Message
            <textarea
              name="text"
              required
              maxLength={240}
              rows={2}
              className="mt-1 block w-full resize-y rounded-lg border border-[#e2e7dc] bg-white px-3 py-2 text-xs font-normal outline-none focus:border-[#9db18f]"
              placeholder="Share an update with your school community"
            />
          </label>
          <button
            type="submit"
            disabled={mutationState.isLoading}
            className="mt-3 rounded-lg bg-[#314b39] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#47664e]"
          >
            {mutationState.isLoading ? 'Publishing…' : 'Publish announcement'}
          </button>
          {formError && <p role="alert" className="mt-2 text-xs text-red-700">{formError}</p>}
          </motion.form>
        )}
      </AnimatePresence>
      <div className="space-y-1">
        {isLoading && <p className="py-6 text-center text-xs text-[#879186]">Loading announcements…</p>}
        {error && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
        {announcements.slice(0, limit).map((announcement) => {
          const item = recordFrom(announcement)
          return (
          <article
            key={announcement.id}
            className="flex gap-3 border-b border-[#eff0eb] py-3 last:border-0 last:pb-0"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#e8eee0] text-[#48644c]">
              <MaterialIcon className="text-[19px]">
                campaign
              </MaterialIcon>
            </span>
            <div>
              <h3 className="text-xs font-semibold text-[#35463a]">
                {String(item.title ?? '')}
              </h3>
              <p className="mt-1 text-[11px] leading-5 text-[#788479]">
                {String(item.body ?? '')}
              </p>
              <p className="mt-1.5 text-[10px] text-[#9aa39a]">
                {displayDate(item.publishedAt)}
              </p>
            </div>
          </article>
          )
        })}
        {!isLoading && !error && announcements.length === 0 && (
          <p className="py-6 text-center text-xs text-[#879186]">No announcements have been published.</p>
        )}
      </div>
    </Panel>
  )
}
