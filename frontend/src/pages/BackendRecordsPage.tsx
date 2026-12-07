import { useMemo, useState, type FormEvent } from 'react'
import { MaterialIcon } from '../components/MaterialIcon'
import { Modal } from '../components/Modal'
import { PageAction } from '../components/PageAction'
import { PageHeading } from '../components/PageHeading'
import { getApiErrorMessage } from '../lib/api'
import {
  useBackendMutationMutation,
  useBackendQueryQuery,
  type ApiRecord,
} from '../store/api'
import type { UserRole } from '../types/school'

type FieldType = 'text' | 'email' | 'date' | 'number' | 'password' | 'json'

interface FormField {
  name: string
  label: string
  type?: FieldType
  required?: boolean
  help?: string
}

interface ManagedResource {
  key: string
  label: string
  path: string
  viewRoles?: UserRole[]
  createPath?: string
  createRoles?: UserRole[]
  editRoles?: UserRole[]
  deleteRoles?: UserRole[]
  fields: FormField[]
}

const resources: ManagedResource[] = [
  {
    key: 'users', label: 'Users', path: '/users',
    viewRoles: ['Administrator'],
    editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'fullName', label: 'Full name' },
      { name: 'role', label: 'Role', help: 'admin, teacher, student, or parent' },
      { name: 'password', label: 'New password', type: 'password', help: 'Leave blank to keep the current password.' },
    ],
  },
  {
    key: 'students', label: 'Students', path: '/students',
    viewRoles: ['Administrator', 'Teacher'],
    editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'admissionNumber', label: 'Admission number' },
      { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
    ],
  },
  {
    key: 'teachers', label: 'Teachers', path: '/teachers',
    viewRoles: ['Administrator', 'Teacher'],
    editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'employeeNumber', label: 'Employee number' },
      { name: 'hireDate', label: 'Hire date', type: 'date' },
    ],
  },
  {
    key: 'parents', label: 'Parents', path: '/parents',
    viewRoles: ['Administrator', 'Teacher'],
    editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [{ name: 'phone', label: 'Phone number' }],
  },
  {
    key: 'classes', label: 'Classes', path: '/classes', createPath: '/classes',
    createRoles: ['Administrator'], editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'name', label: 'Class name', required: true },
      { name: 'gradeLevel', label: 'Grade level', required: true },
      { name: 'academicYear', label: 'Academic year', required: true },
    ],
  },
  {
    key: 'subjects', label: 'Subjects', path: '/subjects', createPath: '/subjects',
    createRoles: ['Administrator'], editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'name', label: 'Subject name', required: true },
      { name: 'code', label: 'Subject code', required: true },
    ],
  },
  {
    key: 'class-subjects', label: 'Class subjects', path: '/class-subjects', createPath: '/class-subjects',
    createRoles: ['Administrator'], editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'classId', label: 'Class ID', required: true },
      { name: 'subjectId', label: 'Subject ID', required: true },
      { name: 'teacherId', label: 'Teacher account ID', required: true },
    ],
  },
  {
    key: 'enrollments', label: 'Enrollments', path: '/enrollments', createPath: '/enrollments',
    viewRoles: ['Administrator', 'Teacher'],
    createRoles: ['Administrator'], editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'studentId', label: 'Student account ID', required: true },
      { name: 'classId', label: 'Class ID', required: true },
      { name: 'status', label: 'Status', help: 'Defaults to active.' },
    ],
  },
  {
    key: 'attendance', label: 'Attendance', path: '/attendance', createPath: '/attendance',
    viewRoles: ['Administrator', 'Teacher'],
    createRoles: ['Teacher'], editRoles: ['Teacher'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'classSubjectId', label: 'Class subject ID', required: true },
      { name: 'attendanceDate', label: 'Date', type: 'date', required: true },
      { name: 'records', label: 'Attendance records (JSON array)', type: 'json', required: true, help: '[{"enrollmentId":"...","status":"present"}]' },
    ],
  },
  {
    key: 'assignments', label: 'Assignments', path: '/assignments', createPath: '/assignments',
    createRoles: ['Teacher'], editRoles: ['Teacher'], deleteRoles: ['Administrator', 'Teacher'],
    fields: [
      { name: 'classSubjectId', label: 'Class subject ID', required: true },
      { name: 'title', label: 'Title', required: true },
      { name: 'description', label: 'Description', required: true },
      { name: 'dueAt', label: 'Due date', type: 'date', required: true },
      { name: 'maxPoints', label: 'Maximum points', type: 'number', required: true },
    ],
  },
  {
    key: 'grades', label: 'Grades', path: '/grades', createPath: '/grades',
    viewRoles: ['Administrator', 'Teacher'],
    createRoles: ['Teacher'], deleteRoles: ['Administrator', 'Teacher'],
    fields: [
      { name: 'assignmentId', label: 'Assignment ID', required: true },
      { name: 'enrollmentId', label: 'Enrollment ID', required: true },
      { name: 'pointsEarned', label: 'Points earned', type: 'number', required: true },
      { name: 'feedback', label: 'Feedback' },
    ],
  },
  {
    key: 'announcements', label: 'Announcements', path: '/announcements', createPath: '/announcements',
    createRoles: ['Administrator', 'Teacher'], editRoles: ['Administrator', 'Teacher'], deleteRoles: ['Administrator', 'Teacher'],
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'body', label: 'Message', type: 'json', required: true, help: 'Enter the announcement text as a JSON string.' },
      { name: 'classIds', label: 'Class IDs (JSON array)', type: 'json', help: '[] for a school-wide announcement.' },
    ],
  },
  {
    key: 'fee-types', label: 'Fee types', path: '/fees/types', createPath: '/fees/types',
    viewRoles: ['Administrator'],
    createRoles: ['Administrator'], editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'name', label: 'Fee name', required: true },
      { name: 'description', label: 'Description' },
    ],
  },
  {
    key: 'fee-assessments', label: 'Fee assessments', path: '/fees/assessments', createPath: '/fees/assessments',
    viewRoles: ['Administrator'],
    createRoles: ['Administrator'], editRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'studentId', label: 'Student account ID', required: true },
      { name: 'feeTypeId', label: 'Fee type ID', required: true },
      { name: 'amount', label: 'Amount', type: 'number', required: true },
      { name: 'dueDate', label: 'Due date', type: 'date', required: true },
      { name: 'status', label: 'Status', help: 'pending, partial, paid, overdue, or waived' },
    ],
  },
  {
    key: 'payments', label: 'Payments', path: '/payments', createPath: '/payments',
    viewRoles: ['Administrator'],
    createRoles: ['Administrator'], deleteRoles: ['Administrator'],
    fields: [
      { name: 'studentId', label: 'Student account ID', required: true },
      { name: 'amount', label: 'Amount', type: 'number', required: true },
      { name: 'paymentMethod', label: 'Payment method', required: true },
      { name: 'reference', label: 'Reference', required: true },
      { name: 'allocations', label: 'Allocations (JSON array)', type: 'json', help: 'Optional: [{"feeAssessmentId":"...","allocatedAmount":12.5}]' },
    ],
  },
]

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && 'id' in value
}

function asRows(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord)
  if (typeof value === 'object' && value !== null && 'data' in value) {
    const data = (value as { data?: unknown }).data
    if (Array.isArray(data)) return data.filter(isRecord)
  }
  return []
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

function inputValue(value: unknown, type: FieldType): string {
  if (type === 'json') return value === undefined ? '' : JSON.stringify(value, null, 2)
  if (type === 'date' && typeof value === 'string') return value.slice(0, 10)
  return value === null || value === undefined ? '' : String(value)
}

function roleCanUse(allowed: UserRole[] | undefined, role: UserRole): boolean {
  return Boolean(allowed?.includes(role))
}

export function BackendRecordsPage({ role }: { role: UserRole }) {
  const [selectedKey, setSelectedKey] = useState(resources[0].key)
  const [editing, setEditing] = useState<ApiRecord | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [mutation, mutationState] = useBackendMutationMutation()
  const availableResources = resources.filter(
    (item) => !item.viewRoles || item.viewRoles.includes(role),
  )
  const resource = availableResources.find((item) => item.key === selectedKey)
    ?? availableResources.find((item) => item.key === 'classes')
    ?? availableResources[0]
  const { data, error, isLoading } = useBackendQueryQuery(
    { path: resource.path },
    { refetchOnMountOrArgChange: true },
  )
  const rows = useMemo(() => asRows(data), [data])
  const canCreate = roleCanUse(resource.createRoles, role) && Boolean(resource.createPath)
  const canEdit = roleCanUse(resource.editRoles, role)
  const canDelete = roleCanUse(resource.deleteRoles, role)

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setFormError('')
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    const values = new FormData(event.currentTarget)
    const body: Record<string, unknown> = {}

    try {
      for (const field of resource.fields) {
        const raw = String(values.get(field.name) ?? '').trim()
        if (!raw) continue
        if (field.type === 'number') {
          const number = Number(raw)
          if (!Number.isFinite(number)) throw new Error(`${field.label} must be a valid number.`)
          body[field.name] = number
        } else if (field.type === 'json') {
          body[field.name] = JSON.parse(raw) as unknown
        } else {
          body[field.name] = raw
        }
      }

      await mutation({
        path: editing ? `${resource.path}/${editing.id}` : resource.createPath!,
        method: editing ? 'PATCH' : 'POST',
        body,
      }).unwrap()
      closeForm()
    } catch (saveError) {
      setFormError(saveError instanceof SyntaxError
        ? 'Enter valid JSON for the JSON field.'
        : saveError instanceof Error && !('status' in saveError)
          ? saveError.message
          : getApiErrorMessage(saveError))
    }
  }

  const remove = async (row: ApiRecord) => {
    if (!window.confirm(`Delete this ${resource.label.toLowerCase()} record? This cannot be undone.`)) return
    setDeleteError('')
    try {
      await mutation({
        path: `${resource.path}/${row.id}`,
        method: 'DELETE',
      }).unwrap()
    } catch (removeError) {
      setDeleteError(getApiErrorMessage(removeError))
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="School administration"
        title="Backend records"
        description="Manage records through the same authenticated endpoints used by the school API."
        action={canCreate ? (
          <PageAction
            icon="add"
            label={`Add ${resource.label.replace(/s$/, '')}`}
            onClick={() => {
              setEditing(null)
              setFormError('')
              setFormOpen(true)
            }}
          />
        ) : undefined}
      />
      <section className="rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="block text-[11px] font-semibold text-[#526357]">
            Record type
            <select
              value={selectedKey}
              onChange={(event) => {
                setSelectedKey(event.target.value)
                setDeleteError('')
              }}
              className="mt-1.5 block min-w-56 rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
            >
              {availableResources.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </label>
          <p className="text-[11px] text-[#89948a]">
            {rows.length} record{rows.length === 1 ? '' : 's'}
          </p>
        </div>
        {(error || deleteError) && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {deleteError || getApiErrorMessage(error)}
          </p>
        )}
        {isLoading ? (
          <p className="py-10 text-center text-xs text-[#89948a]">Loading records…</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-160 border-collapse text-left">
              <thead>
                <tr className="border-b border-[#edf0e9] text-[10px] font-semibold tracking-[.08em] text-[#849084] uppercase">
                  <th className="px-2 py-3">ID</th>
                  {resource.fields.slice(0, 3).map((field) => <th key={field.name} className="px-2 py-3">{field.label}</th>)}
                  {(canEdit || canDelete) && <th className="px-2 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f1ec]">
                {rows.map((row) => (
                  <tr key={row.id} className="text-xs">
                    <td className="max-w-40 truncate px-2 py-3 font-mono text-[10px] text-[#788479]" title={row.id}>{row.id}</td>
                    {resource.fields.slice(0, 3).map((field) => (
                      <td key={field.name} className="max-w-48 truncate px-2 py-3 text-[#526357]" title={displayValue(row[field.name])}>
                        {displayValue(row[field.name] ?? (
                          field.name === 'fullName' || field.name === 'email'
                            ? (row.user as Record<string, unknown> | undefined)?.[field.name]
                            : undefined
                        ))}
                      </td>
                    ))}
                    {(canEdit || canDelete) && (
                      <td className="px-2 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(row)
                                setFormError('')
                                setFormOpen(true)
                              }}
                              className="rounded-md border border-[#e5e9df] px-2.5 py-1.5 text-[10px] font-semibold text-[#526357] hover:bg-[#f1f4ed]"
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void remove(row)}
                              disabled={mutationState.isLoading}
                              className="rounded-md border border-red-100 px-2.5 py-1.5 text-[10px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={4 + Number(canEdit || canDelete)} className="px-2 py-10 text-center text-xs text-[#89948a]">
                      No {resource.label.toLowerCase()} records were returned.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {formOpen && (
        <Modal
          title={`${editing ? 'Edit' : 'Add'} ${resource.label.replace(/s$/, '')}`}
          onClose={closeForm}
        >
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            {resource.fields.map((field) => (
              <label key={field.name} className={`text-[11px] font-semibold text-[#526357] ${field.type === 'json' ? 'sm:col-span-2' : ''}`}>
                {field.label}
                {field.type === 'json' ? (
                  <textarea
                    name={field.name}
                    required={field.required && !editing}
                    rows={field.name === 'body' ? 4 : 3}
                    defaultValue={inputValue(editing?.[field.name], field.type)}
                    className="mt-1.5 block w-full resize-y rounded-lg border border-[#e5e9df] px-3 py-2.5 font-mono text-xs font-normal outline-none focus:border-[#9db18f]"
                  />
                ) : (
                  <input
                    name={field.name}
                    type={field.type ?? 'text'}
                    required={field.required && !editing}
                    min={field.type === 'number' ? '0' : undefined}
                    step={field.type === 'number' ? '0.01' : undefined}
                    defaultValue={inputValue(editing?.[field.name], field.type ?? 'text')}
                    placeholder={field.help}
                    className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                  />
                )}
                {field.help && <span className="mt-1 block font-normal text-[#89948a]">{field.help}</span>}
              </label>
            ))}
            {formError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{formError}</p>}
            <div className="flex gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={mutationState.isLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60"
              >
                <MaterialIcon className="text-base">{editing ? 'save' : 'add'}</MaterialIcon>
                {mutationState.isLoading ? 'Saving…' : editing ? 'Save changes' : 'Create record'}
              </button>
              <button type="button" onClick={closeForm} className="rounded-lg border border-[#e5e9df] px-4 py-2.5 text-xs font-semibold text-[#526357]">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
