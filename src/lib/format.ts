// Utilidades de formato en español (España).

const eur = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
})

export function formatMoney(value: number | null | undefined): string {
  if (value == null) return '—'
  return eur.format(value)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

// Devuelve el periodo "YYYY-MM" del mes actual.
export function currentPeriod(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// "2025-07" -> "Julio 2025"
export function formatPeriod(period: string | null | undefined): string {
  if (!period) return '—'
  const [y, m] = period.split('-').map(Number)
  if (!y || !m) return period
  const nombre = new Date(y, m - 1, 1).toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  })
  return nombre.charAt(0).toUpperCase() + nombre.slice(1)
}

// Días que faltan (negativo si ya pasó) hasta una fecha.
export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const target = new Date(dateStr)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

// Día en que realmente se cobra dentro de un mes: si el día pactado no existe
// (el 31 en febrero, por ejemplo) se pasa al último día del mes.
export function effectivePayDay(period: string, day: number): number {
  const [y, m] = period.split('-').map(Number)
  const ultimo = new Date(y, m, 0).getDate()
  return Math.min(Math.max(day, 1), ultimo)
}

// Fecha de vencimiento "YYYY-MM-DD" de un día de pago en un mes concreto.
export function dueDateFor(period: string, day: number): string {
  return `${period}-${String(effectivePayDay(period, day)).padStart(2, '0')}`
}

// Mueve un periodo "YYYY-MM" adelante o atrás.
export function shiftPeriod(period: string, months: number): string {
  const [y, m] = period.split('-').map(Number)
  const d = new Date(y, m - 1 + months, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// Días del mes repartidos en semanas de lunes a domingo, con huecos (null)
// al principio y al final para cuadrar la rejilla.
export function monthGrid(period: string): (number | null)[][] {
  const [y, m] = period.split('-').map(Number)
  const dias = new Date(y, m, 0).getDate()
  // getDay() da 0 para domingo; lo giramos para que la semana empiece en lunes.
  const primer = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const celdas: (number | null)[] = [
    ...Array<null>(primer).fill(null),
    ...Array.from({ length: dias }, (_, i) => i + 1),
  ]
  while (celdas.length % 7 !== 0) celdas.push(null)
  return Array.from({ length: celdas.length / 7 }, (_, i) => celdas.slice(i * 7, i * 7 + 7))
}
