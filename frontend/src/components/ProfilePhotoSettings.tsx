import { useState, type ChangeEvent } from 'react'
import { Panel } from './Panel'
import { getApiErrorMessage } from '../lib/api'
import { useCurrentUserQuery, useUpdateProfileImageMutation } from '../store/api'

interface CloudinaryUploadResponse {
  secure_url?: unknown
  error?: { message?: unknown }
}

function isUploadResponse(value: unknown): value is CloudinaryUploadResponse {
  return typeof value === 'object' && value !== null
}

export function ProfilePhotoSettings() {
  const { data: user } = useCurrentUserQuery()
  const [updateProfileImage, { isLoading: saving }] = useUpdateProfileImageMutation()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  if (user?.role !== 'student' && user?.role !== 'teacher') return null

  const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    setError('')
    setStatus('')
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('The image must be 5 MB or smaller.')
      return
    }

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
    if (!cloudName || !uploadPreset) {
      setError('Cloudinary is not configured. Contact the school administrator.')
      return
    }

    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', uploadPreset)
    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        { method: 'POST', body: formData },
      )
      const result: unknown = await response.json()
      if (!response.ok) {
        const message = isUploadResponse(result) && typeof result.error?.message === 'string'
          ? result.error.message
          : 'Cloudinary could not upload this image.'
        throw new Error(message)
      }
      if (!isUploadResponse(result) || typeof result.secure_url !== 'string') {
        throw new Error('Cloudinary returned an invalid image response.')
      }

      await updateProfileImage({ profileImageUrl: result.secure_url }).unwrap()
      setStatus('Profile photo updated.')
    } catch (uploadError) {
      setError(uploadError instanceof Error
        ? uploadError.message
        : getApiErrorMessage(uploadError))
    }
  }

  return (
    <Panel title="Profile photo" subtitle="Student and teacher profiles only">
      <div className="flex flex-wrap items-center gap-4">
        {user.profileImageUrl ? (
          <img
            src={user.profileImageUrl}
            alt={`${user.fullName ?? user.role} profile`}
            className="size-20 rounded-full border border-[#e5e9df] object-cover"
          />
        ) : (
          <span
            aria-label="No profile photo"
            className="flex size-20 items-center justify-center rounded-full bg-[#e6ecdf] text-xs font-semibold uppercase text-[#55705a]"
          >
            {(user.fullName ?? user.role).split(/\s+/).map((part) => part[0]).join('').slice(0, 2)}
          </span>
        )}
        <label className="cursor-pointer rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e]">
          {saving ? 'Uploading…' : user.profileImageUrl ? 'Change photo' : 'Upload photo'}
          <input
            type="file"
            accept="image/*"
            disabled={saving}
            onChange={(event) => void uploadPhoto(event)}
            className="sr-only"
          />
        </label>
      </div>
      <p className="mt-3 text-[10px] text-[#89948a]">Image files only, up to 5 MB.</p>
      {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
      {status && <p role="status" className="mt-3 text-xs text-[#526357]">{status}</p>}
    </Panel>
  )
}
