import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MaterialIcon } from '../components/MaterialIcon'
import { getApiErrorMessage } from '../lib/api'
import { useLoginMutation } from '../store/api'
import { useAppDispatch } from '../store/hooks'
import { setToken, setUser } from '../store/authSlice'

export function SignInPage() {
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const [error, setError] = useState('')
  const [login, { isLoading: submitting }] = useLoginMutation()

  useEffect(() => {
    document.title = 'Sign in · Little Oak School'
  }, [])

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)

    try {
      const { token, user } = await login({
        email: String(form.get('email')),
        password: String(form.get('password')),
      }).unwrap()
      dispatch(setToken(token))
      dispatch(setUser(user))
      navigate('/overview')
    } catch (loginError) {
      setError(getApiErrorMessage(loginError))
    }
  }

  return (
    <main className="grid min-h-screen bg-[#faf8f2] text-[#202924] lg:grid-cols-[1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#253e36] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <Link to="/" className="flex items-center gap-3 self-start">
          <span className="flex size-11 items-center justify-center rounded-full bg-[#f3a077] text-[#202924]">
            <MaterialIcon>park</MaterialIcon>
          </span>
          <span className="font-display text-2xl font-bold tracking-tight">
            little oak
          </span>
        </Link>
        <div className="relative z-10 max-w-lg">
          <p className="text-xs font-bold tracking-[.2em] text-[#c8d8ad] uppercase">
            A place to grow, together
          </p>
          <h1 className="mt-5 font-display text-5xl leading-tight font-semibold tracking-tight">
            Welcome back to your school community.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-white/70">
            Keep up with the day, connect with your school, and celebrate every
            little milestone.
          </p>
        </div>
        <p className="text-xs text-white/50">Little Oak School · Demo portal</p>
        <span className="absolute -right-28 -bottom-36 size-[440px] rounded-full border border-white/10" />
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-10 inline-flex items-center gap-2 text-xs font-semibold text-[#59625b] hover:text-[#202924] lg:hidden"
          >
            <MaterialIcon className="text-lg">park</MaterialIcon>
            Little Oak School
          </Link>
          <p className="eyebrow">School community</p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#202924]">
            Sign in
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#59625b]">
            Sign in with your school account.
          </p>

          <div className="mt-5 text-right">
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#202924] underline decoration-[#253e36] underline-offset-4"
            >
              Forgot password?
            </Link>
          </div>

          <form onSubmit={signIn} className="mt-8 space-y-5">
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#202924]">
                Email address
              </span>
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="you@littleoak.edu"
                className="w-full rounded-xl border border-[#dce5b9] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#253e36]"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#202924]">
                Password
              </span>
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#dce5b9] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#253e36]"
              />
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#202924] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#3d6052] disabled:cursor-wait disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
              <MaterialIcon className="text-lg">arrow_forward</MaterialIcon>
            </button>
          </form>

          <p className="mt-6 rounded-xl bg-[#dce5b9] px-4 py-3 text-[11px] leading-5 text-[#59625b]">
            Your account is authenticated by the school server. Administrator
            access is required to create student, teacher, or parent records.
          </p>
          <p className="mt-6 text-center text-sm text-[#59625b]">
            Need an account?{' '}
            <Link
              to="/signup"
              className="font-semibold text-[#202924] underline decoration-[#253e36] underline-offset-4"
            >
              Contact your administrator
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
