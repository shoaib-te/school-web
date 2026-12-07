import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MaterialIcon } from '../components/MaterialIcon'
import { getApiErrorMessage } from '../lib/api'
import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from '../store/api'

function AuthPageFrame({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#faf8f2] px-5 py-10 text-[#202924]">
      <section className="w-full max-w-md rounded-2xl border border-[#dce5b9] bg-white p-7 shadow-[0_12px_36px_rgba(37,62,54,.1)] sm:p-9">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#202924]">
          <MaterialIcon>park</MaterialIcon>
          Little Oak School
        </Link>
        <h1 className="mt-8 font-display text-3xl font-semibold tracking-tight text-[#202924]">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#59625b]">{description}</p>
        {children}
      </section>
    </main>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [requestReset, { isLoading }] = useForgotPasswordMutation()

  useEffect(() => {
    document.title = 'Forgot password · Little Oak School'
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    try {
      await requestReset({ email }).unwrap()
      setSubmitted(true)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    }
  }

  return (
    <AuthPageFrame
      title="Forgot your password?"
      description="Enter the email address linked to your school account. If it matches, we’ll email you a reset link."
    >
      {submitted ? (
        <p role="status" className="mt-6 rounded-xl bg-[#dce5b9] px-4 py-3 text-sm leading-6 text-[#202924]">
          If an account exists for that email, a password reset link will be sent. Check your inbox.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold text-[#202924]">
            Email address
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@littleoak.edu"
              className="mt-2 w-full rounded-xl border border-[#dce5b9] bg-white px-4 py-3.5 text-sm font-normal outline-none transition focus:border-[#253e36]"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-[#202924] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#3d6052] disabled:opacity-60"
          >
            {isLoading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-[#59625b]">
        Remember your password?{' '}
        <Link to="/signin" className="font-semibold text-[#202924] underline decoration-[#253e36] underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthPageFrame>
  )
}

export function ResetPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [error, setError] = useState('')
  const [completed, setCompleted] = useState(false)
  const [resetPassword, { isLoading }] = useResetPasswordMutation()

  useEffect(() => {
    document.title = 'Reset password · Little Oak School'
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const newPassword = String(form.get('newPassword') ?? '')
    const confirmPassword = String(form.get('confirmPassword') ?? '')
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    try {
      await resetPassword({ token, newPassword }).unwrap()
      setCompleted(true)
      setSearchParams({}, { replace: true })
    } catch (resetError) {
      setError(getApiErrorMessage(resetError))
    }
  }

  return (
    <AuthPageFrame
      title="Set a new password"
      description="Choose a new password with at least 8 characters."
    >
      {completed ? (
        <p role="status" className="mt-6 rounded-xl bg-[#dce5b9] px-4 py-3 text-sm leading-6 text-[#202924]">
          Your password has been reset. You can now sign in with the new password.
        </p>
      ) : !token ? (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
          This reset link is missing its token. Request a new reset link.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold text-[#202924]">
            New password
            <input
              name="newPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="mt-2 w-full rounded-xl border border-[#dce5b9] bg-white px-4 py-3.5 text-sm font-normal outline-none transition focus:border-[#253e36]"
            />
          </label>
          <label className="block text-xs font-semibold text-[#202924]">
            Confirm new password
            <input
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="mt-2 w-full rounded-xl border border-[#dce5b9] bg-white px-4 py-3.5 text-sm font-normal outline-none transition focus:border-[#253e36]"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-[#202924] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#3d6052] disabled:opacity-60"
          >
            {isLoading ? 'Updating…' : 'Reset password'}
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-[#59625b]">
        <Link to="/signin" className="font-semibold text-[#202924] underline decoration-[#253e36] underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </AuthPageFrame>
  )
}
