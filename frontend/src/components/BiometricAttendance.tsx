import { useState } from 'react'
import { startAuthentication } from '@simplewebauthn/browser'
import { getApiErrorMessage, getBiometricErrorMessage } from '../lib/api'
import { recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendMutationMutation, useBackendQueryQuery, useCurrentUserQuery } from '../store/api'
import { Panel } from './Panel'

type OptionsJSON = Parameters<typeof startAuthentication>[0]['optionsJSON']

export function BiometricAttendance() {
  const { data: user } = useCurrentUserQuery()
  const [classSubjectId, setClassSubjectId] = useState('')
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [mutate, { isLoading }] = useBackendMutationMutation()
  const { data, error, isLoading: statusLoading } = useBackendQueryQuery(
    { path: '/attendance/biometric/status' },
    { skip: user?.role !== 'student' && user?.role !== 'teacher' },
  )
  const status = recordFrom(data)
  const classes = rowsFrom(status.classSubjects)
  const hasPasskey = Number(status.credentialCount ?? 0) > 0
  const checkedIn = user?.role === 'teacher'
    ? Boolean(status.checkedInAt)
    : Boolean(recordFrom(classes.find((item) => item.id === classSubjectId)).checkedIn)

  const checkIn = async () => {
    setActionError('')
    setMessage('')
    try {
      const optionsResult = recordFrom(await mutate({
        path: '/attendance/biometric/check-in/options',
        method: 'POST',
      }).unwrap())
      const assertion = await startAuthentication({
        optionsJSON: optionsResult as unknown as OptionsJSON,
      })
      const result = await mutate({
        path: '/attendance/biometric/check-in/verify',
        method: 'POST',
        body: {
          response: assertion,
          ...(user?.role === 'student' && { classSubjectId }),
        },
      }).unwrap()
      setMessage(String(recordFrom(result).message ?? 'Attendance recorded'))
    } catch (error) {
      setActionError(getBiometricErrorMessage(error))
    }
  }

  return (
    <Panel title="Biometric attendance" subtitle="Verify with your device passkey to record today’s attendance">
      {statusLoading && <p className="text-xs text-[#879186]">Loading attendance status…</p>}
      {error && <p role="alert" className="text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      {!statusLoading && !error && !hasPasskey && (
        <p className="text-xs leading-5 text-[#788479]">
          Register a biometric passkey in Settings before using fingerprint attendance.
        </p>
      )}
      {!statusLoading && !error && hasPasskey && user?.role === 'student' && classes.length === 0 && (
        <p className="text-xs leading-5 text-[#788479]">
          No active class subjects are available for attendance.
        </p>
      )}
      {!statusLoading && !error && hasPasskey && user?.role === 'student' && classes.length > 0 && (
        <label className="mb-3 block max-w-md text-[11px] font-semibold text-[#526357]">
          Class subject
          <select
            value={classSubjectId}
            onChange={(event) => setClassSubjectId(event.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
          >
            <option value="">Choose your class subject</option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {String(item.label)}{item.checkedIn ? ' · Recorded' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      {checkedIn && <p role="status" className="mb-3 text-xs text-[#526b53]">Attendance is recorded for today.</p>}
      {message && <p role="status" className="mb-3 text-xs text-[#526b53]">{message}</p>}
      {actionError && <p role="alert" className="mb-3 text-xs text-red-700">{actionError}</p>}
      {hasPasskey && (user?.role === 'teacher' || classes.length > 0) && (
        <button
          type="button"
          onClick={checkIn}
          disabled={isLoading || checkedIn || (user?.role === 'student' && !classSubjectId)}
          className="rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? 'Verifying…' : checkedIn ? 'Attendance recorded' : 'Verify and check in'}
        </button>
      )}
    </Panel>
  )
}
