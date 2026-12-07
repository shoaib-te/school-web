import { useState, type FormEvent } from 'react'
import { PageHeading } from '../components/PageHeading'
import { Panel } from '../components/Panel'
import { getApiErrorMessage } from '../lib/api'
import { useBackendMutationMutation } from '../store/api'
import { pageDescriptions } from './pageDescriptions'

const roles = [
  { value: 'student', label: 'Students' },
  { value: 'parent', label: 'Parents' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'admin', label: 'Admins' },
] as const

interface BroadcastResult {
  sent: number
  failed: number
  recipientCount: number
}

export function EmailBroadcastPage() {
  const [sendBroadcast, { isLoading }] = useBackendMutationMutation()
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [error, setError] = useState('')
  const [result, setResult] = useState<BroadcastResult | null>(null)

  const toggleRole = (role: string) => {
    setSelectedRoles((selected) => selected.includes(role)
      ? selected.filter((item) => item !== role)
      : [...selected, role])
    setError('')
    setResult(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    setError('')
    setResult(null)
    if (selectedRoles.length === 0) {
      setError('Select at least one recipient group.')
      return
    }

    const form = new FormData(formElement)
    try {
      const response = await sendBroadcast({
        path: '/emails/broadcast',
        method: 'POST',
        body: {
          roles: selectedRoles,
          subject: String(form.get('subject') ?? ''),
          message: String(form.get('message') ?? ''),
        },
      }).unwrap()
      if (
        typeof response !== 'object' ||
        response === null ||
        !('sent' in response) ||
        typeof response.sent !== 'number' ||
        !('recipientCount' in response) ||
        typeof response.recipientCount !== 'number'
      ) {
        throw new Error('The server returned an invalid email delivery result.')
      }
      setResult({
        sent: response.sent,
        failed: 'failed' in response && typeof response.failed === 'number' ? response.failed : 0,
        recipientCount: response.recipientCount,
      })
      formElement.reset()
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : getApiErrorMessage(sendError))
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="School communications"
        title="Send email"
        description={pageDescriptions.email}
      />
      <Panel title="Email recipients" subtitle="Each recipient gets a separate email">
        <form onSubmit={submit} className="space-y-5">
          <fieldset>
            <legend className="text-xs font-semibold text-[#35463a]">Send to</legend>
            <p className="mt-1 text-[10px] text-[#89948a]">
              All accounts in the roles you select will receive the email.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {roles.map((role) => (
                <label
                  key={role.value}
                  className="flex items-center gap-2 rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs text-[#526357]"
                >
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes(role.value)}
                    onChange={() => toggleRole(role.value)}
                    className="accent-[#253e36]"
                  />
                  {role.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-xs font-semibold text-[#35463a]">
            Subject
            <input
              name="subject"
              required
              maxLength={200}
              className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              placeholder="Email subject"
            />
          </label>
          <label className="block text-xs font-semibold text-[#35463a]">
            Message
            <textarea
              name="message"
              required
              maxLength={10000}
              rows={9}
              className="mt-1.5 block w-full resize-y rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal leading-5 outline-none focus:border-[#9db18f]"
              placeholder="Write your school email"
            />
          </label>
          <p className="text-[10px] leading-4 text-[#89948a]">
            Emails are delivered individually; recipients will not see each other’s email addresses.
          </p>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          {result && (
            <p role="status" className="rounded-lg bg-[#edf2e8] px-3 py-2.5 text-xs text-[#526357]">
              Email sent to {result.sent} of {result.recipientCount} accounts.
            </p>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60"
          >
            {isLoading ? 'Sending…' : 'Send email'}
          </button>
        </form>
      </Panel>
    </>
  )
}
