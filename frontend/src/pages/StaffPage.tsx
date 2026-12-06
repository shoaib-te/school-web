import { useState, type FormEvent } from 'react'
import { PageHeading } from '../components/PageHeading'
import { pageDescriptions } from './pageDescriptions'
import { PageAction } from '../components/PageAction'
import { Modal } from '../components/Modal'
import { getApiErrorMessage } from '../lib/api'
import {
  useListParentsQuery,
  useListTeachersQuery,
  useRegisterAccountMutation,
} from '../store/api'

export function StaffPage() {
  const [inviteOpen, setInviteOpen] = useState(false)
  const [accountType, setAccountType] = useState<'teacher' | 'parent'>('teacher')
  const [submitError, setSubmitError] = useState('')
  const [created, setCreated] = useState(false)
  const { data: teachersResponse, error: teachersError } = useListTeachersQuery()
  const { data: parentsResponse } = useListParentsQuery()
  const [registerAccount, { isLoading: submitting }] = useRegisterAccountMutation()
  const closeForm = () => {
    setInviteOpen(false)
    setSubmitError('')
    setCreated(false)
  }
  const createAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError('')
    const form = new FormData(event.currentTarget)
    try {
      await registerAccount({
        fullName: String(form.get('fullName')),
        email: String(form.get('email')),
        password: String(form.get('password')),
        role: accountType,
        ...(accountType === 'teacher'
          ? {
              employeeNumber: String(form.get('employeeNumber')),
              hireDate: String(form.get('hireDate')),
            }
          : { phone: String(form.get('phone')) }),
      }).unwrap()
      setCreated(true)
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    }
  }

  const staff = [
    ...(teachersResponse?.data ?? []).map((teacher) => {
      const user = teacher.user as { fullName?: string | null; email?: string } | undefined
      const name = String(user?.fullName ?? 'Unnamed teacher')
      return {
        id: String(teacher.id),
        name,
        title: `Teacher · ${String(teacher.employeeNumber ?? '')}`,
        email: String(user?.email ?? ''),
        initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
        color: 'bg-[#f5d7c2]',
      }
    }),
    ...(parentsResponse?.data ?? []).map((parent) => {
      const user = parent.user as { fullName?: string | null; email?: string } | undefined
      const name = String(user?.fullName ?? 'Unnamed parent')
      return {
        id: String(parent.id),
        name,
        title: 'Parent',
        email: String(user?.email ?? ''),
        initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
        color: 'bg-[#e9d9ed]',
      }
    }),
  ]

  return (
    <>
      <PageHeading
        eyebrow="People & teams"
        title="Staff directory"
        description={pageDescriptions.staff}
        action={
          <PageAction
            icon={inviteOpen ? 'close' : 'person_add'}
            label={inviteOpen ? 'Cancel' : 'Create account'}
            onClick={() => {
              if (inviteOpen) closeForm()
              else setInviteOpen(true)
            }}
          />
        }
      />
      {inviteOpen && (
        <Modal title="Create a school account" onClose={closeForm}>
          {created ? (
            <div className="space-y-4">
              <p role="status" className="rounded-lg bg-[#edf2e8] px-4 py-3 text-sm text-[#526357]">
                {accountType === 'teacher' ? 'Teacher' : 'Parent'} account created successfully.
              </p>
              <p className="text-xs text-[#788479]">
                The account is saved in the school database.
              </p>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e]"
              >
                Done
              </button>
            </div>
          ) : (
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={createAccount}>
            <label className="text-[11px] font-semibold text-[#526357]">
              Account type
              <select
                value={accountType}
                onChange={(event) => {
                  setAccountType(event.target.value === 'parent' ? 'parent' : 'teacher')
                  setSubmitError('')
                }}
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              >
                <option value="teacher">Teacher</option>
                <option value="parent">Parent</option>
              </select>
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Full name
              <input
                required
                name="fullName"
                autoComplete="name"
                placeholder="Staff member name"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Email address
              <input
                required
                type="email"
                name="email"
                autoComplete="email"
                placeholder="name@littleoak.school"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Temporary password
              <input
                required
                type="password"
                name="password"
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            {accountType === 'teacher' ? (
              <>
                <label className="text-[11px] font-semibold text-[#526357]">
                  Employee number
                  <input
                    required
                    name="employeeNumber"
                    placeholder="e.g. EMP-1024"
                    className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                  />
                </label>
                <label className="text-[11px] font-semibold text-[#526357]">
                  Hire date
                  <input
                    required
                    type="date"
                    name="hireDate"
                    className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                  />
                </label>
              </>
            ) : (
              <label className="text-[11px] font-semibold text-[#526357]">
                Phone number
                <input
                  required
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  placeholder="+1 555 000 0000"
                  className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                />
              </label>
            )}
            {submitError && (
              <p role="alert" className="text-xs text-red-700 sm:col-span-2">
                {submitError}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-fit rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e] disabled:cursor-wait disabled:opacity-60 sm:col-span-2"
            >
              {submitting ? 'Creating account…' : `Create ${accountType}`}
            </button>
          </form>
          )}
        </Modal>
      )}
      {teachersError && (
        <p role="alert" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {getApiErrorMessage(teachersError)}
        </p>
      )}
      {parentsResponse && (
        <p className="mb-3 text-[10px] text-[#89948a]">
          {parentsResponse.data.length} parent accounts loaded.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {staff.map(({ id, name, title, email, initials, color }) => (
          <article
            key={id}
            className="rounded-2xl border border-[#e9ebe4] bg-white p-4"
          >
            <div className="flex items-center gap-3">
              <span className={`avatar !size-11 !border-0 ${color}`}>
                {initials}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#35463a]">{name}</h3>
                <p className="mt-1 text-[10px] text-[#89948a]">{title}</p>
                <p className="mt-1 text-[10px] text-[#89948a]">{email}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#eff0eb] pt-3">
              <span className="text-[10px] text-[#89948a]">School account</span>
              <span className="text-[10px] font-semibold text-[#54724e]">{title}</span>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
