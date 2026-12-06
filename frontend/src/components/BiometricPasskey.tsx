import { useState } from 'react'
import { startRegistration } from '@simplewebauthn/browser'
import { getBiometricErrorMessage } from '../lib/api'
import { recordFrom } from '../lib/backendData'
import { useBackendMutationMutation, useBackendQueryQuery, useCurrentUserQuery } from '../store/api'
import { Panel } from './Panel'

type OptionsJSON = Parameters<typeof startRegistration>[0]['optionsJSON']

export function BiometricPasskey() {
  const { data: user } = useCurrentUserQuery()
  const { data: status } = useBackendQueryQuery(
    { path: '/attendance/biometric/status' },
    { skip: user?.role !== 'student' && user?.role !== 'teacher' },
  )
  const [mutate, { isLoading }] = useBackendMutationMutation()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const count = Number(recordFrom(status).credentialCount ?? 0)

  const register = async () => {
    setMessage('')
    setError('')
    try {
      const options = recordFrom(await mutate({
        path: '/attendance/biometric/register/options',
        method: 'POST',
      }).unwrap())
      const response = await startRegistration({
        optionsJSON: options as unknown as OptionsJSON,
      })
      const result = await mutate({
        path: '/attendance/biometric/register/verify',
        method: 'POST',
        body: { response },
      }).unwrap()
      setMessage(String(recordFrom(result).message ?? 'Passkey registered'))
    } catch (error) {
      setError(getBiometricErrorMessage(error))
    }
  }

  if (user?.role !== 'student' && user?.role !== 'teacher') return null

  return (
    <Panel title="Fingerprint / device passkey" subtitle="Register this device’s biometric authenticator for attendance">
      <p className="mb-4 text-xs leading-5 text-[#788479]">
        Your fingerprint stays on your device. The device verifies you using biometrics or its configured secure unlock method.
        {count > 0 ? ` ${count} passkey${count === 1 ? '' : 's'} registered.` : ' No passkeys registered yet.'}
      </p>
      {message && <p role="status" className="mb-3 text-xs text-[#526b53]">{message}</p>}
      {error && <p role="alert" className="mb-3 text-xs text-red-700">{error}</p>}
      <button
        type="button"
        onClick={register}
        disabled={isLoading}
        className="rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e] disabled:opacity-60"
      >
        {isLoading ? 'Waiting for device…' : count ? 'Register another passkey' : 'Register biometric passkey'}
      </button>
    </Panel>
  )
}
