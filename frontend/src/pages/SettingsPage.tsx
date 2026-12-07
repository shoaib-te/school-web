import { useState, type FormEvent } from 'react'
import { Panel } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { getApiErrorMessage } from '../lib/api'
import { useChangePasswordMutation } from '../store/api'
import { BiometricPasskey } from '../components/BiometricPasskey'
import { ProfilePhotoSettings } from '../components/ProfilePhotoSettings'
import { pageDescriptions } from './pageDescriptions'

export function SettingsPage() {
  const [passwordError, setPasswordError] = useState('')
  const [passwordUpdated, setPasswordUpdated] = useState(false)
  const [changePassword, { isLoading }] = useChangePasswordMutation()

  const submitPasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordUpdated(false)
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const currentPassword = String(form.get('currentPassword') ?? '')
    const newPassword = String(form.get('newPassword') ?? '')
    const confirmPassword = String(form.get('confirmPassword') ?? '')
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.')
      return
    }

    try {
      await changePassword({ currentPassword, newPassword }).unwrap()
      formElement.reset()
      setPasswordUpdated(true)
    } catch (error) {
      setPasswordError(getApiErrorMessage(error))
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="School management"
        title="Workspace settings"
        description={pageDescriptions.settings}
      />
      <Panel title="School profile" subtitle="Backend configuration">
        <p className="text-xs leading-5 text-[#788479]">
          School profile settings are not currently exposed by the backend.
        </p>
      </Panel>
      <div className="mt-5">
        <ProfilePhotoSettings />
      </div>
      <div className="mt-5">
        <BiometricPasskey />
      </div>
      <div className="mt-5">
        <Panel title="Change password" subtitle="Update your school account password">
          <form onSubmit={submitPasswordChange} className="grid gap-4 sm:grid-cols-2">
            <label className="text-[11px] font-semibold text-[#526357]">
              Current password
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <span />
            <label className="text-[11px] font-semibold text-[#526357]">
              New password
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Confirm new password
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            {passwordError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{passwordError}</p>}
            {passwordUpdated && <p role="status" className="text-xs text-[#526357] sm:col-span-2">Password updated successfully.</p>}
            <button
              type="submit"
              disabled={isLoading}
              className="w-fit rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60"
            >
              {isLoading ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </Panel>
      </div>
    </>
  )
}
