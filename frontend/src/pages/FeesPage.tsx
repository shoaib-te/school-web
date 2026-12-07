import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FeePanel, Panel } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, formatPKR, recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendMutationMutation, useBackendQueryQuery, useCurrentUserQuery } from '../store/api'
import type { UserRole } from '../types/school'
import { pageDescriptions } from './pageDescriptions'

type PaymentProvider = 'easypaisa'

function isProviderRedirectAllowed(provider: PaymentProvider, value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  const allowedHosts: Record<PaymentProvider, string[]> = {
    easypaisa: ['easypaystg.easypaisa.com.pk', 'easypaycheckout.easypaisa.com.pk'],
  }
  return url.protocol === 'https:' && allowedHosts[provider].includes(url.hostname)
}

function submitHostedCheckout(provider: PaymentProvider, checkout: Record<string, unknown>) {
  const redirectForm = checkout.redirectForm
  if (typeof redirectForm === 'string') {
    const parsed = new DOMParser().parseFromString(redirectForm, 'text/html')
    const providerForm = parsed.querySelector('form')
    if (!providerForm || !isProviderRedirectAllowed(provider, providerForm.getAttribute('action') ?? '')) {
      throw new Error('The payment provider returned an invalid checkout form.')
    }

    const method = providerForm.method.toUpperCase()
    if (method !== 'POST' && method !== 'GET') {
      throw new Error('The payment provider returned an unsupported checkout method.')
    }
    const form = document.createElement('form')
    form.method = method
    form.action = providerForm.action
    for (const input of providerForm.querySelectorAll<HTMLInputElement>('input[type="hidden"][name]')) {
      const field = document.createElement('input')
      field.type = 'hidden'
      field.name = input.name
      field.value = input.value
      form.appendChild(field)
    }
    document.body.appendChild(form)
    form.submit()
    return
  }

  const redirectUrl = checkout.redirectUrl
  if (
    typeof redirectUrl !== 'string' ||
    checkout.redirectMethod !== 'GET' ||
    !isProviderRedirectAllowed(provider, redirectUrl)
  ) {
    throw new Error('The payment provider returned an invalid checkout destination.')
  }
  window.location.assign(redirectUrl)
}

function StudentFeeCheckout() {
  const [searchParams] = useSearchParams()
  const { data: user } = useCurrentUserQuery()
  const studentId = user?.role === 'student' ? user.studentAccount?.id : undefined
  const { data: childrenData } = useBackendQueryQuery(
    { path: '/parents/me/children' },
    { skip: user?.role !== 'parent' },
  )
  const children = useMemo(() => rowsFrom(childrenData), [childrenData])
  const firstChild = recordFrom(recordFrom(children[0]).student)
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const resolvedStudentId = studentId || selectedStudentId || (typeof firstChild.id === 'string' ? firstChild.id : '')
  const { data: feesData, error: feesError, isLoading: feesLoading } = useBackendQueryQuery(
    { path: `/fees/students/${resolvedStudentId}` },
    { skip: !resolvedStudentId },
  )
  const [startCheckout, { isLoading: startingCheckout }] = useBackendMutationMutation()
  const [checkoutError, setCheckoutError] = useState('')
  const assessments = Array.isArray(recordFrom(feesData).assessments)
    ? recordFrom(feesData).assessments as unknown[]
    : []
  const outstanding = assessments
    .map(recordFrom)
    .filter((assessment) => assessment.status !== 'waived')
    .map((assessment) => {
      const allocations = Array.isArray(assessment.allocations) ? assessment.allocations : []
      const paid = allocations.reduce((sum, allocation) => sum + Number(recordFrom(allocation).allocatedAmount ?? 0), 0)
      return { assessment, remaining: Math.max(0, Number(assessment.amount ?? 0) - paid) }
    })
    .filter(({ remaining }) => remaining > 0)
  const totalOutstanding = outstanding.reduce((sum, item) => sum + item.remaining, 0)
  const gatewayStatus = searchParams.get('gatewayPayment')

  const beginPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutError('')
    if (!resolvedStudentId) {
      setCheckoutError('Select a linked student account before paying.')
      return
    }
    const form = new FormData(event.currentTarget)
    const provider = String(form.get('provider')) as PaymentProvider
    try {
      const response = await startCheckout({
        path: '/payments/checkout',
        method: 'POST',
        body: {
          studentId: resolvedStudentId,
          provider,
          customerPhone: String(form.get('customerPhone') ?? ''),
        },
      }).unwrap()
      submitHostedCheckout(provider, recordFrom(response))
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : getApiErrorMessage(error))
    }
  }

  return (
    <div className="space-y-4">
      {gatewayStatus && (
        <p
          role={gatewayStatus === 'success' ? 'status' : 'alert'}
          className={`rounded-xl px-4 py-3 text-xs ${gatewayStatus === 'success' ? 'bg-[#edf4e9] text-[#426645]' : 'bg-[#fbefe5] text-[#a45236]'}`}
        >
          {gatewayStatus === 'success'
            ? 'Payment confirmed. Your fee balance has been updated.'
            : gatewayStatus === 'pending'
              ? 'Your payment is still processing. Refresh fees shortly to check the latest status.'
              : 'Payment was not completed. You can try again or choose another provider.'}
        </p>
      )}
      {user?.role === 'parent' && children.length > 1 && (
        <label className="block text-xs font-semibold text-[#526357]">
          Pay fees for
          <select
            value={resolvedStudentId}
            onChange={(event) => setSelectedStudentId(event.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs"
          >
            {children.map((child) => {
              const row = recordFrom(recordFrom(child).student)
              return (
                <option key={String(row.id)} value={String(row.id)}>
                  {String(recordFrom(row.user).fullName ?? 'Student')}
                </option>
              )
            })}
          </select>
        </label>
      )}
      <FeePanel studentIdOverride={resolvedStudentId || undefined} />
      <Panel title="Pay outstanding fees" subtitle="Payments are processed securely by EasyPaisa">
        {feesLoading && <p className="py-4 text-xs text-[#879186]">Loading fee assessments…</p>}
        {feesError && <p role="alert" className="py-3 text-xs text-red-700">{getApiErrorMessage(feesError)}</p>}
        {!feesLoading && !feesError && totalOutstanding <= 0 && (
          <p className="py-4 text-xs text-[#788479]">There are no outstanding fees to pay.</p>
        )}
        {!feesLoading && !feesError && totalOutstanding > 0 && (
          <>
            <div className="mb-4 divide-y divide-[#edf0e9]">
              {outstanding.map(({ assessment, remaining }) => (
                <div key={String(assessment.id)} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                  <span>
                    <span className="block text-xs font-semibold text-[#35463a]">
                      {String(recordFrom(assessment.feeType).name ?? 'Fee')}
                    </span>
                    <span className="mt-1 block text-[10px] text-[#89948a]">Due {displayDate(assessment.dueDate)}</span>
                  </span>
                  <span className="text-xs font-semibold text-[#35463a]">{formatPKR(remaining)}</span>
                </div>
              ))}
            </div>
            <p className="mb-4 border-t border-[#edf0e9] pt-3 text-sm font-semibold text-[#35463a]">
              Total due: {formatPKR(totalOutstanding)}
            </p>
            <form onSubmit={beginPayment} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="provider" value="easypaisa" />
              <p className="text-[11px] font-semibold text-[#526357]">Payment provider: EasyPaisa</p>
              <label className="text-[11px] font-semibold text-[#526357]">
                Pakistani mobile number
                <input
                  name="customerPhone"
                  required
                  type="tel"
                  pattern="(?:\+92|0)3[0-9]{9}"
                  placeholder="03XXXXXXXXX"
                  autoComplete="tel"
                  className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs"
                />
              </label>
              {checkoutError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{checkoutError}</p>}
              <button
                type="submit"
                disabled={startingCheckout || totalOutstanding <= 0}
                className="w-fit rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60 sm:col-span-2"
              >
                {startingCheckout ? 'Connecting to provider…' : `Continue to payment · ${formatPKR(totalOutstanding)}`}
              </button>
            </form>
          </>
        )}
      </Panel>
    </div>
  )
}

function AdminStaffPayouts() {
  const [recipientRole, setRecipientRole] = useState<'teacher' | 'parent'>('teacher')
  const [recipientSearch, setRecipientSearch] = useState('')
  const [payoutError, setPayoutError] = useState('')
  const [payoutSuccess, setPayoutSuccess] = useState('')
  const [createPayout, { isLoading: savingPayout }] = useBackendMutationMutation()
  const {
    data: recipientsData,
    error: recipientsError,
    isLoading: recipientsLoading,
  } = useBackendQueryQuery({
    path: '/payouts/recipients',
    params: { recipientRole, q: recipientSearch || undefined, limit: 100 },
  })
  const {
    data: payoutsData,
    error: payoutsError,
    isLoading: payoutsLoading,
  } = useBackendQueryQuery({ path: '/payouts', params: { limit: 100 } })

  const recipients = useMemo(
    () => rowsFrom(recipientsData).map((recipient) => {
      const user = recordFrom(recipient)
      return {
        id: typeof user.id === 'string' ? user.id : '',
        name: String(user.fullName ?? user.email ?? 'School account'),
        email: String(user.email ?? ''),
      }
    }).filter((recipient) => recipient.id),
    [recipientsData],
  )
  const payouts = useMemo(() => rowsFrom(payoutsData), [payoutsData])

  const submitPayout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPayoutError('')
    setPayoutSuccess('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await createPayout({
        path: '/payouts',
        method: 'POST',
        body: {
          recipientUserId: String(form.get('recipientUserId') ?? ''),
          recipientRole,
          amount: String(form.get('amount') ?? ''),
          paymentMethod: String(form.get('paymentMethod') ?? ''),
          reference: String(form.get('reference') ?? ''),
          paidAt: String(form.get('paidAt') ?? '') || undefined,
          note: String(form.get('note') ?? ''),
        },
      }).unwrap()
      formElement.reset()
      setPayoutSuccess('Payout record saved. The money transfer itself is completed outside this app.')
    } catch (error) {
      setPayoutError(getApiErrorMessage(error))
    }
  }

  return (
    <Panel title="Staff and parent payouts" subtitle="Record completed cash, bank, or cheque payments made outside the portal">
      <form onSubmit={submitPayout} className="mb-5 grid gap-3 rounded-xl bg-[#dce5b9] p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-[11px] font-semibold text-[#526357]">
          Recipient type
          <select
            value={recipientRole}
            onChange={(event) => {
              setRecipientRole(event.target.value as 'teacher' | 'parent')
              setRecipientSearch('')
              setPayoutError('')
            }}
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal"
          >
            <option value="teacher">Teacher</option>
            <option value="parent">Parent</option>
          </select>
        </label>
        <label className="text-[11px] font-semibold text-[#526357]">
          Search recipients
          <input
            value={recipientSearch}
            onChange={(event) => setRecipientSearch(event.target.value)}
            maxLength={100}
            placeholder="Name or email"
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal"
          />
        </label>
        <label className="text-[11px] font-semibold text-[#526357]">
          Recipient
          <select
            name="recipientUserId"
            required
            disabled={recipientsLoading || recipients.length === 0}
            className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal disabled:opacity-60"
          >
            <option value="">
              {recipientsLoading ? 'Loading accounts…' : `Select a ${recipientRole}`}
            </option>
            {recipients.map((recipient) => (
              <option key={recipient.id} value={recipient.id}>
                {recipient.name}{recipient.email && recipient.email !== recipient.name ? ` · ${recipient.email}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold text-[#526357]">
          Amount (PKR)
          <input name="amount" type="number" min="0.01" step="0.01" required className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal" />
        </label>
        <label className="text-[11px] font-semibold text-[#526357]">
          Payment method
          <select name="paymentMethod" required className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal">
            <option value="bank_transfer">Bank transfer</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="text-[11px] font-semibold text-[#526357]">
          Reference / receipt number
          <input name="reference" required maxLength={100} placeholder="Bank transaction or receipt ID" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal" />
        </label>
        <label className="text-[11px] font-semibold text-[#526357]">
          Date paid
          <input name="paidAt" type="date" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal" />
        </label>
        <label className="text-[11px] font-semibold text-[#526357] sm:col-span-2 lg:col-span-3">
          Note (optional)
          <input name="note" maxLength={500} placeholder="Salary month, reimbursement details, or other note" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal" />
        </label>
        {recipientsError && (
          <p role="alert" className="text-xs text-red-700 sm:col-span-2 lg:col-span-3">
            {getApiErrorMessage(recipientsError)}
          </p>
        )}
        {!recipientsLoading && recipients.length === 0 && !recipientsError && (
          <p className="text-xs text-[#879186] sm:col-span-2 lg:col-span-3">No matching {recipientRole} accounts. Try another search.</p>
        )}
        {payoutError && <p role="alert" className="text-xs text-red-700 sm:col-span-2 lg:col-span-3">{payoutError}</p>}
        {payoutSuccess && <p role="status" className="text-xs text-[#426645] sm:col-span-2 lg:col-span-3">{payoutSuccess}</p>}
        <button
          type="submit"
          disabled={savingPayout || recipients.length === 0}
          className="w-fit rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60 sm:col-span-2 lg:col-span-3"
        >
          {savingPayout ? 'Saving payout record…' : 'Record completed payout'}
        </button>
      </form>

      <h3 className="mb-2 text-xs font-semibold text-[#35463a]">Recent payout records</h3>
      {payoutsLoading && <p className="py-4 text-xs text-[#879186]">Loading payouts…</p>}
      {payoutsError && <p role="alert" className="py-3 text-xs text-red-700">{getApiErrorMessage(payoutsError)}</p>}
      <div className="divide-y divide-[#edf0e9]">
        {!payoutsLoading && payouts.map((payout) => {
          const row = recordFrom(payout)
          const recipient = recordFrom(row.recipient)
          return (
            <div key={payout.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[#35463a]">{String(recipient.fullName ?? recipient.email ?? 'Account')}</span>
                <span className="mt-1 block text-[10px] text-[#89948a]">
                  {String(row.recipientRole ?? '')} · {String(row.paymentMethod ?? '').replace('_', ' ')} · {String(row.reference ?? '')} · {displayDate(row.paidAt)}
                </span>
                {typeof row.note === 'string' && row.note && (
                  <span className="mt-1 block text-[10px] text-[#89948a]">{row.note}</span>
                )}
              </span>
              <span className="shrink-0 text-xs font-semibold text-[#526b53]">{formatPKR(row.amount)}</span>
            </div>
          )
        })}
        {!payoutsLoading && !payoutsError && payouts.length === 0 && (
          <p className="py-5 text-center text-xs text-[#879186]">No staff or parent payouts have been recorded.</p>
        )}
      </div>
    </Panel>
  )
}

function AdminFeeRecords() {
  const [creatingFeeType, setCreatingFeeType] = useState(false)
  const [feeTypeError, setFeeTypeError] = useState('')
  const [createFeeType, { isLoading: savingFeeType }] = useBackendMutationMutation()
  const {
    data: feeTypesData,
    error: feeTypesQueryError,
    isLoading: feeTypesLoading,
  } = useBackendQueryQuery({ path: '/fees/types' })
  const { data: assessmentData, error: assessmentError, isLoading: assessmentsLoading } =
    useBackendQueryQuery({ path: '/fees/assessments', params: { limit: 100 } })
  const { data: paymentData, error: paymentError, isLoading: paymentsLoading } =
    useBackendQueryQuery({ path: '/payments', params: { limit: 100 } })
  const assessments = useMemo(() => rowsFrom(assessmentData), [assessmentData])
  const payments = useMemo(() => rowsFrom(paymentData), [paymentData])
  const outstanding = assessments.filter((assessment) => {
    const status = recordFrom(assessment).status
    return status !== 'paid' && status !== 'waived'
  })

  const submitFeeType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFeeTypeError('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await createFeeType({
        path: '/fees/types',
        method: 'POST',
        body: {
          name: String(form.get('name') ?? ''),
          description: String(form.get('description') ?? ''),
        },
      }).unwrap()
      formElement.reset()
      setCreatingFeeType(false)
    } catch (error) {
      setFeeTypeError(getApiErrorMessage(error))
    }
  }

  return (
    <div className="space-y-4">
      <Panel
        title="Fee types"
        subtitle="Create fee categories available for student assessments"
        action={
          <button
            type="button"
            onClick={() => {
              setFeeTypeError('')
              setCreatingFeeType((open) => !open)
            }}
            className="rounded-lg bg-[#202924] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#3d6052]"
          >
            {creatingFeeType ? 'Cancel' : 'Add fee type'}
          </button>
        }
      >
        {creatingFeeType && (
          <form onSubmit={submitFeeType} className="mb-4 grid gap-3 rounded-xl bg-[#dce5b9] p-4 sm:grid-cols-2">
            <label className="text-[11px] font-semibold text-[#526357]">
              Fee name
              <input
                name="name"
                required
                maxLength={100}
                placeholder="e.g. Fall 2026 Tuition"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Description
              <input
                name="description"
                maxLength={500}
                placeholder="Optional details"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            {feeTypeError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{feeTypeError}</p>}
            <button
              type="submit"
              disabled={savingFeeType}
              className="w-fit rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60 sm:col-span-2"
            >
              {savingFeeType ? 'Saving…' : 'Create fee type'}
            </button>
          </form>
        )}
        {feeTypesQueryError && <p role="alert" className="mb-3 text-xs text-red-700">{getApiErrorMessage(feeTypesQueryError)}</p>}
        {feeTypesLoading ? (
          <p className="py-4 text-xs text-[#879186]">Loading fee types…</p>
        ) : (
          <div className="divide-y divide-[#edf0e9]">
            {rowsFrom(feeTypesData).map((feeType) => (
              <div key={feeType.id} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs font-semibold text-[#35463a]">{String(feeType.name ?? 'Fee')}</p>
                <p className="mt-1 text-[10px] text-[#89948a]">{String(feeType.description ?? '') || 'No description'}</p>
              </div>
            ))}
            {!feeTypesQueryError && rowsFrom(feeTypesData).length === 0 && (
              <p className="py-4 text-xs text-[#879186]">No fee types yet. Add one to use it in student assessments.</p>
            )}
          </div>
        )}
      </Panel>
      <div className="grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
      <Panel title="Fee assessments" subtitle="Assessment records from the backend">
        {assessmentsLoading && <p className="py-5 text-xs text-[#879186]">Loading assessments…</p>}
        {assessmentError && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(assessmentError)}</p>}
        <div className="divide-y divide-[#edf0e9]">
          {!assessmentsLoading && assessments.map((assessment) => {
            const row = recordFrom(assessment)
            const feeType = recordFrom(row.feeType)
            return (
              <div key={assessment.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span>
                  <span className="block text-xs font-semibold text-[#35463a]">{String(feeType.name ?? 'Fee')}</span>
                  <span className="mt-1 block text-[10px] text-[#89948a]">Student {String(row.studentId ?? '')} · Due {displayDate(row.dueDate)}</span>
                </span>
                <span className="text-right">
                  <span className="block text-xs font-semibold text-[#35463a]">{formatPKR(row.amount)}</span>
                  <span className="mt-1 block text-[10px] text-[#89948a]">{String(row.status ?? 'pending')}</span>
                </span>
              </div>
            )
          })}
          {!assessmentsLoading && !assessmentError && assessments.length === 0 && <p className="py-6 text-center text-xs text-[#879186]">No fee assessments are available.</p>}
        </div>
        {!assessmentsLoading && !assessmentError && outstanding.length > 0 && (
          <p className="mt-3 border-t border-[#edf0e9] pt-3 text-xs text-[#788479]">{outstanding.length} unpaid or partially paid assessment(s).</p>
        )}
      </Panel>
      <Panel title="Recent payments" subtitle="Payment records from the backend">
        {paymentsLoading && <p className="py-5 text-xs text-[#879186]">Loading payments…</p>}
        {paymentError && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(paymentError)}</p>}
        <div className="divide-y divide-[#edf0e9]">
          {!paymentsLoading && payments.map((payment) => {
            const row = recordFrom(payment)
            return (
              <div key={payment.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span>
                  <span className="block text-xs font-semibold text-[#35463a]">Student {String(row.studentId ?? '')}</span>
                  <span className="mt-1 block text-[10px] text-[#89948a]">{displayDate(row.paidAt)} · {String(row.paymentMethod ?? '')}</span>
                </span>
                <span className="text-xs font-semibold text-[#526b53]">{formatPKR(row.amount)}</span>
              </div>
            )
          })}
          {!paymentsLoading && !paymentError && payments.length === 0 && <p className="py-6 text-center text-xs text-[#879186]">No payments have been recorded.</p>}
        </div>
      </Panel>
      </div>
      <AdminStaffPayouts />
    </div>
  )
}

export function FeesPage({ role }: { role: UserRole }) {
  const isAdministrator = role === 'Administrator'
  return (
    <>
      <PageHeading
        eyebrow={isAdministrator ? 'School finances' : 'Family account'}
        title={isAdministrator ? 'Fees & payments' : role === 'Student' ? 'My fees' : 'Fees & payments'}
        description={pageDescriptions.fees}
      />
      {isAdministrator ? (
        <AdminFeeRecords />
      ) : (
        <StudentFeeCheckout />
      )}
    </>
  )
}
