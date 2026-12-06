import { useEffect, type ReactNode } from 'react'
import { MaterialIcon } from './MaterialIcon'

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#17251d]/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="my-auto max-h-[min(90vh,800px)] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#e5e9df] bg-white p-5 shadow-2xl sm:p-7"
      >
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-[#7b8a7c] uppercase">
              School administration
            </p>
            <h2
              id="account-modal-title"
              className="mt-1 font-display text-xl font-semibold text-[#31483a]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[#748176] hover:bg-[#f1f4ed]"
          >
            <MaterialIcon>close</MaterialIcon>
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}
