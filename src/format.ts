export function todayISO(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isISODate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function formatDay(iso: string): string {
  if (!isISODate(iso)) return iso
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function shortDay(iso: string): string {
  if (!isISODate(iso)) return iso
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date)
}

const amountFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

export function formatAmount(value: number): string {
  return amountFormat.format(Number(value.toFixed(3)))
}

export function amountHint(total: number, unit: string): string | null {
  const normalized = unit.trim().toLowerCase()
  if (normalized === 'ml' && total >= 1000) return `${formatAmount(total / 1000)} L`
  if (normalized === 'g' && total >= 1000) return `${formatAmount(total / 1000)} kg`
  return null
}

export function parseAmount(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0.001 || value > 1_000_000) return null
  return value
}

export function parseQuantity(raw: string): number | null {
  const normalized = raw.trim()
  if (!/^\d+$/.test(normalized)) return null
  const value = Number(normalized)
  if (!Number.isInteger(value) || value < 1 || value > 1_000_000) return null
  return value
}

export function joinNames(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0] ?? ''
  const last = names[names.length - 1] ?? ''
  if (names.length === 2) return `${names[0] ?? ''} and ${last}`
  return `${names.slice(0, -1).join(', ')}, and ${last}`
}
