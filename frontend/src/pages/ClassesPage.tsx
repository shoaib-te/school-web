import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { pageDescriptions } from './pageDescriptions'

interface ClassRecord extends ApiRecord {
  name?: string
  gradeLevel?: string
  academicYear?: string
  _count?: { enrollments?: number }
}

interface SubjectRecord extends ApiRecord {
  name?: string
  code?: string
}

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && 'id' in value
}

function rowsFrom(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord)
  if (typeof value === 'object' && value !== null && 'data' in value) {
    const data = (value as { data?: unknown }).data
    return Array.isArray(data) ? data.filter(isRecord) : []
  }
  return []
}

function display(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : '—'
}

export function ClassesPage({ role }: { role: UserRole }) {
  const isAdministrator = role === 'Administrator'
  const [activeTab, setActiveTab] = useState<'classes' | 'subjects'>('classes')
  const [selectedClassId, setSelectedClassId] = useState('')
  const [editingClass, setEditingClass] = useState<ClassRecord | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null)
  const [subjectFormOpen, setSubjectFormOpen] = useState(false)
  const [assignSubjectOpen, setAssignSubjectOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [subjectError, setSubjectError] = useState('')
  const [assignmentError, setAssignmentError] = useState('')
  const [actionError, setActionError] = useState('')
  const [mutation, mutationState] = useBackendMutationMutation()
  const navigate = useNavigate()

  const {
    data: classesData,
    error: classesError,
    isLoading: classesLoading,
  } = useBackendQueryQuery({ path: '/classes' })
  const classes = useMemo(
    () => rowsFrom(classesData) as ClassRecord[],
    [classesData],
  )
  const selectedClass = classes.find((item) => item.id === selectedClassId)
    ?? classes[0]
  const {
    data: rosterData,
    error: rosterError,
    isLoading: rosterLoading,
  } = useBackendQueryQuery(
    { path: `/classes/${selectedClass?.id}/students` },
    { skip: !selectedClass },
  )
  const roster = useMemo(() => rowsFrom(rosterData), [rosterData])
  const {
    data: subjectsData,
    error: subjectsError,
    isLoading: subjectsLoading,
  } = useBackendQueryQuery(
    { path: '/subjects' },
    { skip: !isAdministrator && activeTab !== 'subjects' },
  )
  const subjects = useMemo(
    () => rowsFrom(subjectsData) as SubjectRecord[],
    [subjectsData],
  )
  const {
    data: teachersData,
    error: teachersError,
    isLoading: teachersLoading,
  } = useBackendQueryQuery(
    { path: '/teachers' },
    { skip: !isAdministrator || activeTab !== 'classes' },
  )
  const teachers = useMemo(() => rowsFrom(teachersData), [teachersData])
  const {
    data: classSubjectsData,
    error: classSubjectsError,
    isLoading: classSubjectsLoading,
  } = useBackendQueryQuery(
    {
      path: '/class-subjects',
      params: selectedClass ? { classId: selectedClass.id } : undefined,
    },
    { skip: !selectedClass },
  )
  const classSubjects = useMemo(
    () => rowsFrom(classSubjectsData),
    [classSubjectsData],
  )

  const closeForm = () => {
    setFormOpen(false)
    setEditingClass(null)
    setFormError('')
  }

  const saveClass = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    const form = new FormData(event.currentTarget)
    const gradeLevelInput = String(form.get('gradeLevel') ?? '').trim()
    const gradeLevelNumber = Number(gradeLevelInput.replace(/%$/, '').trim())
    if (!Number.isFinite(gradeLevelNumber) || gradeLevelNumber < 0 || gradeLevelNumber > 100) {
      setFormError('Grade level must be a percentage from 0 to 100.')
      return
    }
    const body = {
      name: String(form.get('name') ?? '').trim(),
      gradeLevel: `${gradeLevelNumber}%`,
      academicYear: editingClass?.academicYear ?? String(new Date().getFullYear()),
    }

    try {
      const saved = await mutation({
        path: editingClass ? `/classes/${editingClass.id}` : '/classes',
        method: editingClass ? 'PATCH' : 'POST',
        body,
      }).unwrap()
      if (!editingClass && isRecord(saved)) setSelectedClassId(saved.id)
      closeForm()
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    }
  }

  const saveSubject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubjectError('')
    const form = new FormData(event.currentTarget)
    const body = {
      name: String(form.get('name') ?? '').trim(),
      code: String(form.get('code') ?? '').trim(),
    }

    try {
      await mutation({
        path: editingSubject ? `/subjects/${editingSubject.id}` : '/subjects',
        method: editingSubject ? 'PATCH' : 'POST',
        body,
      }).unwrap()
      setSubjectFormOpen(false)
      setEditingSubject(null)
    } catch (error) {
      setSubjectError(getApiErrorMessage(error))
    }
  }

  const deleteSubject = async (subject: SubjectRecord) => {
    if (!window.confirm(`Delete ${subject.name ?? 'this subject'}? This cannot be undone.`)) {
      return
    }
    setActionError('')
    try {
      await mutation({
        path: `/subjects/${subject.id}`,
        method: 'DELETE',
      }).unwrap()
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    }
  }

  const assignSubject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAssignmentError('')
    if (!selectedClass) return
    const form = new FormData(event.currentTarget)
    try {
      await mutation({
        path: '/class-subjects',
        method: 'POST',
        body: {
          classId: selectedClass.id,
          subjectId: String(form.get('subjectId') ?? ''),
          teacherId: String(form.get('teacherId') ?? ''),
        },
      }).unwrap()
      setAssignSubjectOpen(false)
    } catch (error) {
      setAssignmentError(getApiErrorMessage(error))
    }
  }

  const removeClassSubject = async (record: ApiRecord) => {
    if (!window.confirm('Remove this subject from the selected class?')) return
    setActionError('')
    try {
      await mutation({
        path: `/class-subjects/${record.id}`,
        method: 'DELETE',
      }).unwrap()
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    }
  }

  const deleteClass = async (schoolClass: ClassRecord) => {
    if (!window.confirm(`Delete ${schoolClass.name ?? 'this class'}? This cannot be undone.`)) {
      return
    }
    setActionError('')
    try {
      await mutation({
        path: `/classes/${schoolClass.id}`,
        method: 'DELETE',
      }).unwrap()
      if (selectedClassId === schoolClass.id) setSelectedClassId('')
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    }
  }

  const switchTab = (tab: 'classes' | 'subjects') => {
    setActiveTab(tab)
    setActionError('')
  }

  return (
    <>
      <PageHeading
        eyebrow="Learning spaces"
        title={isAdministrator ? 'Classes & subjects' : 'My classes'}
        description={pageDescriptions.classes}
        action={isAdministrator && activeTab === 'classes' ? (
          <PageAction
            icon="add"
            label="Add class"
            onClick={() => {
              setEditingClass(null)
              setFormError('')
              setFormOpen(true)
            }}
          />
        ) : isAdministrator && activeTab === 'subjects' ? (
          <PageAction
            icon="add"
            label="Add subject"
            onClick={() => {
              setEditingSubject(null)
              setSubjectError('')
              setSubjectFormOpen(true)
            }}
          />
        ) : undefined}
      />

      <div className="mb-4 flex gap-2" role="tablist" aria-label="Classes and subjects">
        {(['classes', 'subjects'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => switchTab(tab)}
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold capitalize transition ${
              activeTab === tab
                ? 'bg-[#202924] text-white'
                : 'border border-[#e5e9df] bg-white text-[#657367] hover:bg-[#f1f4ed]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {actionError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {actionError}
        </p>
      )}

      {activeTab === 'classes' ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className="rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-[#31483a]">School classes</h2>
              <p className="mt-1 text-[11px] text-[#849084]">
                {isAdministrator
                  ? 'Create and maintain classes for each academic year.'
                  : 'Select a class to view its enrolled students.'}
              </p>
            </div>

            {classesLoading ? (
              <p className="py-8 text-center text-xs text-[#89948a]">Loading classes…</p>
            ) : classesError ? (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {getApiErrorMessage(classesError)}
              </p>
            ) : classes.length ? (
              <div className="space-y-2">
                {classes.map((schoolClass) => (
                  <article
                    key={schoolClass.id}
                    className={`rounded-xl border p-3 ${
                      selectedClass?.id === schoolClass.id
                        ? 'border-[#9db18f] bg-[#f8faf5]'
                        : 'border-[#edf0e9]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedClassId(schoolClass.id)}
                        className="min-w-0 flex-1 text-left"
                        aria-pressed={selectedClass?.id === schoolClass.id}
                      >
                        <span className="block truncate text-sm font-semibold text-[#35463a]">
                          {display(schoolClass.name)}
                        </span>
                        <span className="mt-1 block text-[10px] text-[#89948a]">
                          {display(schoolClass.gradeLevel)} · {display(schoolClass.academicYear)}
                        </span>
                        <span className="mt-2 inline-flex items-center gap-1 text-[10px] text-[#718073]">
                          <MaterialIcon className="text-sm">groups</MaterialIcon>
                          {schoolClass._count?.enrollments ?? 0} enrolled
                        </span>
                      </button>
                      {isAdministrator && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClass(schoolClass)
                              setFormError('')
                              setFormOpen(true)
                            }}
                            className="rounded-md border border-[#e5e9df] px-2.5 py-1.5 text-[10px] font-semibold text-[#526357] hover:bg-[#f1f4ed]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteClass(schoolClass)}
                            disabled={mutationState.isLoading}
                            className="rounded-md border border-red-100 px-2.5 py-1.5 text-[10px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-[#f8faf5] p-4 text-xs text-[#788479]">
                No classes exist yet. {isAdministrator ? 'Use “Add class” to create the first one.' : ''}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="font-display text-lg font-semibold text-[#31483a]">
                {selectedClass ? `${selectedClass.name ?? 'Class'} students` : 'Class roster'}
              </h2>
              <p className="mt-1 text-[11px] text-[#849084]">
                Enrolled students in the selected class.
              </p>
            </div>
            {!selectedClass ? (
              <p className="rounded-xl bg-[#f8faf5] p-4 text-xs text-[#788479]">
                Create or select a class to see its roster.
              </p>
            ) : rosterLoading ? (
              <p className="py-8 text-center text-xs text-[#89948a]">Loading students…</p>
            ) : rosterError ? (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {getApiErrorMessage(rosterError)}
              </p>
            ) : roster.length ? (
              <div className="divide-y divide-[#f0f1ec]">
                {roster.map((enrollment) => {
                  const student = enrollment.student as Record<string, unknown> | undefined
                  const user = student?.user as Record<string, unknown> | undefined
                  const fullName = String(user?.fullName ?? 'Unnamed student')
                  return (
                    <button
                      key={enrollment.id}
                      type="button"
                      onClick={() => navigate(`/students?studentId=${encodeURIComponent(String(student?.id ?? ''))}`)}
                      className="flex w-full items-center gap-3 py-3 text-left hover:bg-[#fafbf8]"
                    >
                      <span className="flex size-9 items-center justify-center rounded-full bg-[#d8e2f3] text-[10px] font-semibold text-[#394b70]">
                        {fullName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-[#35463a]">{fullName}</span>
                        <span className="mt-1 block truncate text-[10px] text-[#89948a]">
                          {String(user?.email ?? student?.admissionNumber ?? 'Student')}
                        </span>
                      </span>
                      <MaterialIcon className="text-lg text-[#89948a]">chevron_right</MaterialIcon>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-[#f8faf5] p-4 text-xs text-[#788479]">
                No students are enrolled in this class yet.
              </p>
            )}
          </section>

          {isAdministrator && (
            <section className="rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5 xl:col-start-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#31483a]">
                    {selectedClass ? `${selectedClass.name ?? 'Class'} subjects` : 'Class subjects'}
                  </h2>
                  <p className="mt-1 text-[11px] text-[#849084]">
                    Assign subjects and teachers to this class.
                  </p>
                </div>
                {selectedClass && (
                  <PageAction
                    icon="add"
                    label="Assign subject"
                    onClick={() => {
                      setAssignmentError('')
                      setAssignSubjectOpen(true)
                    }}
                  />
                )}
              </div>
              {classSubjectsLoading ? (
                <p className="py-6 text-center text-xs text-[#89948a]">Loading class subjects…</p>
              ) : classSubjectsError ? (
                <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {getApiErrorMessage(classSubjectsError)}
                </p>
              ) : classSubjects.length ? (
                <div className="mt-3 divide-y divide-[#f0f1ec]">
                  {classSubjects.map((record) => {
                    const subject = record.subject as Record<string, unknown> | undefined
                    const teacher = record.teacher as Record<string, unknown> | undefined
                    const teacherUser = teacher?.user as Record<string, unknown> | undefined
                    return (
                      <div key={record.id} className="flex items-center gap-3 py-3">
                        <span className="flex size-9 items-center justify-center rounded-xl bg-[#d8e2f3] text-[#405840]">
                          <MaterialIcon>menu_book</MaterialIcon>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-[#35463a]">
                            {display(subject?.name)} · {display(subject?.code)}
                          </span>
                          <span className="mt-1 block truncate text-[10px] text-[#89948a]">
                            Teacher: {display(teacherUser?.fullName ?? teacherUser?.email)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeClassSubject(record)}
                          disabled={mutationState.isLoading}
                          className="rounded-md border border-red-100 px-2.5 py-1.5 text-[10px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Remove
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-[#f8faf5] p-4 text-xs text-[#788479]">
                  No subjects are assigned to this class yet.
                </p>
              )}
            </section>
          )}
        </div>
      ) : (
        <section className="rounded-2xl border border-[#e9ebe4] bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="font-display text-lg font-semibold text-[#31483a]">School subjects</h2>
            <p className="mt-1 text-[11px] text-[#849084]">
              Create subjects here, then assign them with a teacher from a class.
            </p>
          </div>
          {subjectsLoading ? (
            <p className="py-8 text-center text-xs text-[#89948a]">Loading subjects…</p>
          ) : subjectsError ? (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
              {getApiErrorMessage(subjectsError)}
            </p>
          ) : subjects.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {subjects.map((subject) => (
                <article key={subject.id} className="rounded-xl border border-[#edf0e9] p-4">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#d8e2f3] text-[#405840]">
                    <MaterialIcon>menu_book</MaterialIcon>
                  </span>
                  <h3 className="mt-3 font-display text-base font-semibold text-[#31483a]">
                    {display(subject.name)}
                  </h3>
                  <p className="mt-1 text-[10px] text-[#849084]">Code: {display(subject.code)}</p>
                  {isAdministrator && (
                    <div className="mt-4 flex gap-2 border-t border-[#edf0e9] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubject(subject)
                          setSubjectError('')
                          setSubjectFormOpen(true)
                        }}
                        className="rounded-md border border-[#e5e9df] px-2.5 py-1.5 text-[10px] font-semibold text-[#526357] hover:bg-[#f1f4ed]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSubject(subject)}
                        disabled={mutationState.isLoading}
                        className="rounded-md border border-red-100 px-2.5 py-1.5 text-[10px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-[#f8faf5] p-4 text-xs text-[#788479]">
              No subjects are configured yet.
            </p>
          )}
        </section>
      )}

      {formOpen && (
        <Modal
          title={editingClass ? 'Edit class' : 'Add class'}
          onClose={closeForm}
        >
          <form onSubmit={saveClass} className="space-y-4">
            {([
              ['name', 'Class name', editingClass?.name ?? '', 'e.g. Class 5B'],
              ['gradeLevel', 'Grade level (%)', editingClass?.gradeLevel ?? '', 'e.g. 45%'],
            ] as const).map(([name, label, value, placeholder]) => (
              <label key={name} className="block text-[11px] font-semibold text-[#526357]">
                {label}
                <input
                  name={name}
                  required
                  defaultValue={value}
                  placeholder={placeholder}
                  className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
                />
              </label>
            ))}
            {formError && <p role="alert" className="text-xs text-red-700">{formError}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={mutationState.isLoading}
                className="rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60"
              >
                {mutationState.isLoading ? 'Saving…' : editingClass ? 'Save changes' : 'Create class'}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-[#e5e9df] px-4 py-2.5 text-xs font-semibold text-[#526357]"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
      {subjectFormOpen && (
        <Modal
          title={editingSubject ? 'Edit subject' : 'Add subject'}
          onClose={() => {
            setSubjectFormOpen(false)
            setEditingSubject(null)
            setSubjectError('')
          }}
        >
          <form onSubmit={saveSubject} className="space-y-4">
            <label className="block text-[11px] font-semibold text-[#526357]">
              Subject name
              <input
                name="name"
                required
                defaultValue={editingSubject?.name ?? ''}
                placeholder="e.g. Mathematics"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#526357]">
              Subject code
              <input
                name="code"
                required
                defaultValue={editingSubject?.code ?? ''}
                placeholder="e.g. MATH"
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f]"
              />
            </label>
            {subjectError && <p role="alert" className="text-xs text-red-700">{subjectError}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={mutationState.isLoading}
                className="rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60"
              >
                {mutationState.isLoading ? 'Saving…' : editingSubject ? 'Save changes' : 'Create subject'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubjectFormOpen(false)
                  setEditingSubject(null)
                  setSubjectError('')
                }}
                className="rounded-lg border border-[#e5e9df] px-4 py-2.5 text-xs font-semibold text-[#526357]"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
      {assignSubjectOpen && selectedClass && (
        <Modal
          title={`Assign a subject to ${selectedClass.name ?? 'class'}`}
          onClose={() => {
            setAssignSubjectOpen(false)
            setAssignmentError('')
          }}
        >
          <form onSubmit={assignSubject} className="space-y-4">
            {subjectsError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {getApiErrorMessage(subjectsError)}
              </p>
            )}
            {teachersError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {getApiErrorMessage(teachersError)}
              </p>
            )}
            <label className="block text-[11px] font-semibold text-[#526357]">
              Subject
              <select
                name="subjectId"
                required
                disabled={subjectsLoading || !subjects.length}
                defaultValue=""
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f] disabled:opacity-60"
              >
                <option value="" disabled>
                  {subjectsLoading ? 'Loading subjects…' : 'Select a subject'}
                </option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>
              {!subjects.length && !subjectsLoading && (
                <span className="mt-1 block font-normal text-[#89948a]">
                  Create a subject in the Subjects tab first.
                </span>
              )}
            </label>
            <label className="block text-[11px] font-semibold text-[#526357]">
              Teacher
              <select
                name="teacherId"
                required
                disabled={teachersLoading || !teachers.length}
                defaultValue=""
                className="mt-1.5 block w-full rounded-lg border border-[#e5e9df] bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-[#9db18f] disabled:opacity-60"
              >
                <option value="" disabled>
                  {teachersLoading ? 'Loading teachers…' : 'Select a teacher'}
                </option>
                {teachers.map((teacher) => {
                  const user = teacher.user as Record<string, unknown> | undefined
                  return (
                    <option key={teacher.id} value={teacher.id}>
                      {String(user?.fullName ?? user?.email ?? teacher.employeeNumber ?? teacher.id)}
                    </option>
                  )
                })}
              </select>
              {!teachers.length && !teachersLoading && (
                <span className="mt-1 block font-normal text-[#89948a]">
                  Create a teacher account before assigning a subject.
                </span>
              )}
            </label>
            {assignmentError && <p role="alert" className="text-xs text-red-700">{assignmentError}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={mutationState.isLoading || subjectsLoading || teachersLoading || !subjects.length || !teachers.length}
                className="rounded-lg bg-[#202924] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3d6052] disabled:opacity-60"
              >
                {mutationState.isLoading ? 'Assigning…' : 'Assign subject'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAssignSubjectOpen(false)
                  setAssignmentError('')
                }}
                className="rounded-lg border border-[#e5e9df] px-4 py-2.5 text-xs font-semibold text-[#526357]"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
