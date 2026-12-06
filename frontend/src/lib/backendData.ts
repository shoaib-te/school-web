import type { ApiRecord } from '../store/api'

export function isApiRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && 'id' in value
}

export function rowsFrom(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value.filter(isApiRecord)
  if (typeof value !== 'object' || value === null || !('data' in value)) return []
  const data = (value as { data?: unknown }).data
  return Array.isArray(data) ? data.filter(isApiRecord) : []
}

export function recordFrom(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : {}
}

export function displayDate(value: unknown): string {
  if (typeof value !== 'string' && !(value instanceof Date)) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatPKR(value: unknown): string {
  const amount = typeof value === 'number' || typeof value === 'string'
    ? Number(value)
    : Number.NaN
  if (!Number.isFinite(amount)) return 'Rs 0.00'
  return `Rs ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}
