import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { UserRole } from '../types/school'
import { Panel, StudentTable } from '../components/DashboardWidgets'
import { PageHeading } from '../components/PageHeading'
import { pageDescriptions } from './pageDescriptions'
import { PageAction } from '../components/PageAction'
import { Modal } from '../components/Modal'
import { getApiErrorMessage } from '../lib/api'
import { displayDate, formatPKR, recordFrom, rowsFrom } from '../lib/backendData'
import {
  useBackendMutationMutation,
  useBackendQueryQuery,
  useListStudentsQuery,
} from '../store/api'

interface SchoolClass {
  id: string
  name: string
  gradeLevel: string
}

export function StudentsPage({
  role,
  search,
}: {
  role: UserRole
  search: string
}) {
  const isAdministrator = role === 'Administrator'
  const [formOpen, setFormOpen] = useState(false)
  const [feeFormOpen, setFeeFormOpen] = useState(false)
  const [feeError, setFeeError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [created, setCreated] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { data: studentsResponse } = useListStudentsQuery(undefined, {
    skip: !isAdministrator,
  })
  const {
    data: classResponse,
    error: classQueryError,
  } = useBackendQueryQuery(
    { path: '/classes' },
    { skip: !formOpen },
  )
  const [createStudent, { isLoading: submitting }] = useBackendMutationMutation()
  const [createFee, { isLoading: feeSubmitting }] = useBackendMutationMutation()
  const selectedStudentId = searchParams.get('studentId')
  const {
    data: feeTypesResponse,
    error: feeTypesError,
  } = useBackendQueryQuery(
    { path: '/fees/types' },
    { skip: !isAdministrator || (!feeFormOpen && !formOpen) },
  )
  const {
    data: studentFeesResponse,
    error: studentFeesError,
    isLoading: studentFeesLoading,
  } = useBackendQueryQuery(
    { path: '/fees/assessments', params: { studentId: selectedStudentId ?? undefined } },
    { skip: !isAdministrator || !selectedStudentId },
  )
  const closeForm = useCallback(() => {
    setFormOpen(false)
    setSubmitError('')
    setCreated(false)
  }, [])

  const classes = useMemo(() => {
    const records = Array.isArray(classResponse)
      ? classResponse
      : (classResponse as { data?: unknown[] } | undefined)?.data
    return Array.isArray(records) ? records as SchoolClass[] : []
  }, [classResponse])
  const classesError = classQueryError ? getApiErrorMessage(classQueryError) : ''
  const feeTypes = useMemo(
    () => rowsFrom(feeTypesResponse)
      .filter((record): record is typeof record & { name: string } => typeof record.name === 'string')
      .map((record) => ({ id: record.id, name: record.name })),
    [feeTypesResponse],
  )
  const studentFees = useMemo(() => rowsFrom(studentFeesResponse), [studentFeesResponse])

  const submitStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError('')
    const form = new FormData(event.currentTarget)

    try {
      await createStudent({
        path: '/students/onboard',
        method: 'POST',
        body: {
          fullName: String(form.get('fullName')),
          email: String(form.get('email')),
          password: String(form.get('password')),
          admissionNumber: String(form.get('admissionNumber')),
          dateOfBirth: String(form.get('dateOfBirth')),
          classId: String(form.get('classId')),
          parent: {
            fullName: String(form.get('parentFullName')),
            email: String(form.get('parentEmail')),
            password: String(form.get('parentPassword')),
            phone: String(form.get('parentPhone')),
            relationship: String(form.get('relationship')),
          },
          fee: {
            feeTypeId: String(form.get('feeTypeId')),
            amount: Number(form.get('feeAmount')),
          },
        },
      }).unwrap()
      setCreated(true)
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    }
  }

  const students = (studentsResponse?.data ?? []).map((student) => {
    const user = student.user as { fullName?: string | null; email?: string } | undefined
    const name = String(user?.fullName ?? 'Unnamed student')
    return {
      id: String(student.id),
      name,
      email: String(user?.email ?? ''),
      grade: String(student.admissionNumber ?? 'Class unassigned'),
      attendance: typeof student.attendance === 'number' ? student.attendance : null,
      status: String(student.status ?? 'Record'),
      initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
      color: 'bg-[#d8e2f3]',
    }
  })
  const selectedStudent = students.find(
    (student) => student.id === selectedStudentId,
  )

  const submitFee = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedStudentId) return
    setFeeError('')
    const form = new FormData(event.currentTarget)

    try {
      await createFee({
        path: '/fees/assessments',
        method: 'POST',
        body: {
          studentId: selectedStudentId,
          feeTypeId: String(form.get('feeTypeId')),
          amount: Number(form.get('amount')),
          dueDate: String(form.get('dueDate')),
        },
      }).unwrap()
      setFeeFormOpen(false)
    } catch (error) {
      setFeeError(getApiErrorMessage(error))
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="People & learning"
        title={isAdministrator ? 'Students' : 'My students'}
        description={pageDescriptions.students}
        action={
          isAdministrator ? (
            <PageAction
              icon={formOpen ? 'close' : 'person_add'}
              label={formOpen ? 'Close form' : 'Add student'}
              onClick={() => {
                if (formOpen) closeForm()
                else setFormOpen(true)
              }}
            />
          ) : undefined
        }
      />
      {formOpen && (
        <Modal title="Add a student" onClose={closeForm}>
          {created ? (
            <div className="space-y-4">
              <p role="status" className="rounded-lg bg-[#edf2e8] px-4 py-3 text-sm text-[#526357]">
                Student, parent, and fee created successfully.
              </p>
              <p className="text-xs text-[#788479]">
                Student account, class enrollment, parent account, and fee assessment were saved together.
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
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitStudent}>
            <h3 className="border-b border-[#e9ebe4] pb-2 font-display text-sm font-semibold text-[#31483a] sm:col-span-2">
              Student details
            </h3>
            <label className="text-[11px] font-semibold text-[#526357]">
              Full name
              <input
                required
                name="fullName"
                autoComplete="name"
                placeholder="Student full name"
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
                placeholder="student@littleoak.school"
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
            <label className="text-[11px] font-semibold text-[#526357]">
              Admission number
              <input
                required
                name="admissionNumber"
                placeholder="e.g. LO-2401"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Date of birth
              <input
                required
                type="date"
                name="dateOfBirth"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Class
              <select
                required
                name="classId"
                defaultValue=""
                disabled={!classes.length}
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f] disabled:bg-[#f4f5f1]"
              >
                <option value="" disabled>
                  {classes.length ? 'Choose a class' : 'No classes available'}
                </option>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>
                    {schoolClass.gradeLevel} · {schoolClass.name}
                  </option>
                ))}
              </select>
            </label>
            <h3 className="mt-2 border-b border-[#e9ebe4] pb-2 font-display text-sm font-semibold text-[#31483a] sm:col-span-2">
              Parent / guardian details
            </h3>
            <label className="text-[11px] font-semibold text-[#526357]">
              Parent full name
              <input required name="parentFullName" autoComplete="name" placeholder="Parent or guardian full name" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]" />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Parent email address
              <input required type="email" name="parentEmail" autoComplete="email" placeholder="parent@example.com" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]" />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Parent temporary password
              <input required type="password" name="parentPassword" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]" />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Parent phone number
              <input required type="tel" name="parentPhone" autoComplete="tel" placeholder="+92 300 1234567" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]" />
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Relationship to student
              <select name="relationship" defaultValue="Parent" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]">
                <option>Parent</option>
                <option>Mother</option>
                <option>Father</option>
                <option>Guardian</option>
              </select>
            </label>
            <h3 className="mt-2 border-b border-[#e9ebe4] pb-2 font-display text-sm font-semibold text-[#31483a] sm:col-span-2">
              Initial fee assessment
            </h3>
            <label className="text-[11px] font-semibold text-[#526357]">
              Fee type
              <select required name="feeTypeId" defaultValue="" disabled={!feeTypes.length} className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f] disabled:bg-[#f4f5f1]">
                <option value="" disabled>{feeTypes.length ? 'Choose a fee type' : 'No fee types available'}</option>
                {feeTypes.map((feeType) => (
                  <option key={feeType.id} value={feeType.id}>{feeType.name}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-semibold text-[#526357]">
              Amount (Rs)
              <input required name="feeAmount" type="number" min="0.01" step="0.01" placeholder="0.00" className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]" />
            </label>
            {classesError && (
              <p role="alert" className="text-xs text-red-700 sm:col-span-2">
                {classesError}
              </p>
            )}
            {feeTypesError && (
              <p role="alert" className="text-xs text-red-700 sm:col-span-2">
                {getApiErrorMessage(feeTypesError)}
              </p>
            )}
            {!feeTypesError && !feeTypes.length && (
              <p className="text-xs text-[#788479] sm:col-span-2">
                Create a fee type under Manage records → Fee types before adding a student.
              </p>
            )}
            {submitError && (
              <p role="alert" className="text-xs text-red-700 sm:col-span-2">
                {submitError}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting || !classes.length || !feeTypes.length}
              className="w-fit rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e] disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
            >
              {submitting ? 'Creating student, parent & fee…' : 'Create student, parent & fee'}
            </button>
          </form>
          )}
        </Modal>
      )}
      {selectedStudent && (
        <>
          <Panel
            title="Student profile"
            subtitle="Student record"
            className="mb-4"
            action={
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="rounded-lg px-2.5 py-2 text-[10px] font-semibold text-[#647267] hover:bg-[#f1f4ed]"
              >
                Close profile
              </button>
            }
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span className={`avatar !size-14 !border-0 text-lg ${selectedStudent.color}`}>
                {selectedStudent.initials}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-semibold text-[#31483a]">
                  {selectedStudent.name}
                </h2>
                <p className="mt-1 text-xs text-[#788479]">
                  {selectedStudent.id} · {selectedStudent.grade}
                </p>
                <p className="mt-1 break-all text-xs text-[#788479]">
                  {selectedStudent.email}
                </p>
                <p className="mt-2 text-xs font-semibold text-[#526b53]">
                  Attendance: {selectedStudent.attendance}% · {selectedStudent.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(`/messages?recipient=${encodeURIComponent(selectedStudent.name)}`)
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e]"
              >
                <span className="material-symbols-rounded text-[17px]">chat</span>
                Message student
              </button>
            </div>
          </Panel>
          {isAdministrator && (
            <Panel
              title="Student fees"
              subtitle="Fee assessments assigned to this student"
              className="mb-4"
              action={
                <button
                  type="button"
                  onClick={() => {
                    setFeeError('')
                    setFeeFormOpen((open) => !open)
                  }}
                  className="rounded-lg bg-[#314b39] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#47664e]"
                >
                  {feeFormOpen ? 'Cancel' : 'Assign fee'}
                </button>
              }
            >
              {feeFormOpen && (
                <form onSubmit={submitFee} className="mb-4 grid gap-3 rounded-xl bg-[#f7f8f5] p-4 sm:grid-cols-3">
                  <label className="text-[11px] font-semibold text-[#526357]">
                    Fee type
                    <select
                      name="feeTypeId"
                      required
                      defaultValue=""
                      disabled={!feeTypes.length}
                      className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f] disabled:bg-[#f4f5f1]"
                    >
                      <option value="" disabled>
                        {feeTypes.length ? 'Choose a fee type' : 'No fee types available'}
                      </option>
                      {feeTypes.map((feeType) => (
                        <option key={feeType.id} value={feeType.id}>{feeType.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[11px] font-semibold text-[#526357]">
                    Amount (Rs)
                    <input
                      name="amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      placeholder="0.00"
                      className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                    />
                  </label>
                  <label className="text-[11px] font-semibold text-[#526357]">
                    Due date
                    <input
                      name="dueDate"
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                    />
                  </label>
                  {feeTypesError && (
                    <p role="alert" className="text-xs text-red-700 sm:col-span-3">
                      {getApiErrorMessage(feeTypesError)}
                    </p>
                  )}
                  {!feeTypesError && !feeTypes.length && (
                    <p className="text-xs text-[#788479] sm:col-span-3">
                      Create a fee type under Manage records → Fee types before assigning a fee.
                    </p>
                  )}
                  {feeError && (
                    <p role="alert" className="text-xs text-red-700 sm:col-span-3">{feeError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={feeSubmitting || !feeTypes.length}
                    className="w-fit rounded-lg bg-[#314b39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#47664e] disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-3"
                  >
                    {feeSubmitting ? 'Assigning…' : 'Create fee assessment'}
                  </button>
                </form>
              )}
              {studentFeesLoading ? (
                <p className="py-4 text-xs text-[#89948a]">Loading student fees…</p>
              ) : studentFeesError ? (
                <p role="alert" className="py-4 text-xs text-red-700">
                  {getApiErrorMessage(studentFeesError)}
                </p>
              ) : studentFees.length ? (
                <div className="divide-y divide-[#edf0e9]">
                  {studentFees.map((fee) => {
                    const feeRecord = recordFrom(fee)
                    const feeType = recordFrom(feeRecord.feeType)
                    return (
                      <div key={fee.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <span>
                          <span className="block text-xs font-semibold text-[#35463a]">
                            {String(feeType.name ?? 'Fee')}
                          </span>
                          <span className="mt-1 block text-[10px] text-[#89948a]">
                            Due {displayDate(feeRecord.dueDate)}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block text-xs font-semibold text-[#35463a]">
                            {formatPKR(feeRecord.amount)}
                          </span>
                          <span className="mt-1 block text-[10px] text-[#89948a]">
                            {String(feeRecord.status ?? 'pending')}
                          </span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="py-4 text-xs text-[#89948a]">No fees assigned to this student yet.</p>
              )}
            </Panel>
          )}
        </>
      )}
      <Panel
        title="Student directory"
        subtitle="Search and review current student records"
        action={
          <span className="text-[10px] font-medium text-[#89948a]">
            {students.length} student records
          </span>
        }
      >
        <StudentTable
          query={search}
          showEmail={isAdministrator}
          records={students}
        />
      </Panel>
    </>
  )
}
