// Cómo se reparte un gasto entre los meses.
//
// Un gasto anual (el IBI, el seguro) se paga de golpe en un mes, pero cubre
// todo un periodo. Guardamos un único registro con el importe y la fecha
// reales, y aquí decidimos cómo contarlo:
//
//   - "caja": cae entero en el mes en que se pagó. Es el dinero que salió.
//   - "prorrateado": se reparte entre los meses que cubre. Es lo que de verdad
//     cuesta tener la propiedad cada mes.

import type { Expense } from './types'

export type ExpenseView = 'caja' | 'prorrateado'

export const EXPENSE_VIEW_LABEL: Record<ExpenseView, string> = {
  caja: 'Cuando se paga',
  prorrateado: 'Repartido por meses',
}

// 'YYYY-MM-DD' o 'YYYY-MM' -> 'YYYY-MM'
function toPeriod(value: string | null | undefined): string | null {
  if (!value) return null
  const m = /^(\d{4})-(\d{2})/.exec(value)
  return m ? `${m[1]}-${m[2]}` : null
}

function periodToIndex(period: string): number {
  const [y, m] = period.split('-').map(Number)
  return y * 12 + (m - 1)
}

/** Primer mes que cubre el gasto. Si no está definido, el mes en que se pagó. */
export function coverageStart(expense: Expense): string | null {
  return toPeriod(expense.covers_from) ?? toPeriod(expense.period) ?? toPeriod(expense.expense_date)
}

/** Último mes que cubre el gasto. Un anual sin rango se asume de 12 meses. */
export function coverageEnd(expense: Expense): string | null {
  const explicito = toPeriod(expense.covers_to)
  if (explicito) return explicito
  const inicio = coverageStart(expense)
  if (!inicio || expense.recurrence !== 'anual') return inicio
  const [y, m] = inicio.split('-').map(Number)
  const d = new Date(y, m - 1 + 11, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Cuántos meses cubre el gasto (mínimo 1). */
export function coverageMonths(expense: Expense): number {
  if (expense.recurrence !== 'anual') return 1
  const inicio = coverageStart(expense)
  const fin = coverageEnd(expense)
  if (!inicio || !fin) return 12
  return Math.max(1, periodToIndex(fin) - periodToIndex(inicio) + 1)
}

/** Lo que le toca a cada mes cubierto. */
export function monthlyShare(expense: Expense): number {
  return Number(expense.amount) / coverageMonths(expense)
}

/** ¿Este gasto anual cubre el mes indicado? */
export function coversPeriod(expense: Expense, period: string): boolean {
  const inicio = coverageStart(expense)
  const fin = coverageEnd(expense)
  if (!inicio || !fin) return false
  const p = periodToIndex(period)
  return p >= periodToIndex(inicio) && p <= periodToIndex(fin)
}

/** Cuánto pesa un gasto en un mes concreto, según la vista elegida. */
export function amountInPeriod(expense: Expense, period: string, view: ExpenseView): number {
  const esAnual = expense.recurrence === 'anual'

  if (view === 'caja' || !esAnual) {
    return toPeriod(expense.period) === period ? Number(expense.amount) : 0
  }
  return coversPeriod(expense, period) ? monthlyShare(expense) : 0
}

/** Gastos que aparecen en un mes, cada uno con lo que le corresponde. */
export function expensesInPeriod(
  expenses: Expense[],
  period: string,
  view: ExpenseView,
): { expense: Expense; amount: number }[] {
  return expenses
    .map((expense) => ({ expense, amount: amountInPeriod(expense, period, view) }))
    .filter((item) => item.amount > 0)
}

export function totalInPeriod(expenses: Expense[], period: string, view: ExpenseView): number {
  return expenses.reduce((suma, e) => suma + amountInPeriod(e, period, view), 0)
}

/** Texto corto que explica la cobertura de un gasto anual. */
export function coverageLabel(expense: Expense): string {
  if (expense.recurrence !== 'anual') return ''
  const meses = coverageMonths(expense)
  const inicio = coverageStart(expense)
  const fin = coverageEnd(expense)
  if (!inicio || !fin) return `Anual · ${meses} meses`
  return `Anual · cubre ${inicio} a ${fin}`
}
