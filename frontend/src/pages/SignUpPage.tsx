import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { MaterialIcon } from '../components/MaterialIcon'

export function SignUpPage() {
  useEffect(() => {
    document.title = 'School account access · Little Oak School'
  }, [])

  return (
    <main className="grid min-h-screen place-items-center bg-[#faf8f2] px-5 text-[#202924]">
      <section className="w-full max-w-lg rounded-2xl border border-[#dce5b9] bg-white p-8 shadow-[0_12px_36px_rgba(37,62,54,.1)] sm:p-10">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#202924]">
          <MaterialIcon>park</MaterialIcon>
          Little Oak School
        </Link>
        <p className="eyebrow mt-8">School account access</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#202924]">
          Accounts are created by the school
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#59625b]">
          Contact a school administrator to create your account. For security,
          self-service registration is not available.
        </p>
        <Link
          to="/signin"
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#202924] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#3d6052]"
        >
          Go to sign in
          <MaterialIcon className="text-lg">arrow_forward</MaterialIcon>
        </Link>
      </section>
    </main>
  )
}
