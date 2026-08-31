import { useEffect, useState } from 'react'
import type { ExpenseView } from './expenses'

const CLAVE = 'gp:vista-gastos'

/**
 * Recuerda si el usuario quiere ver los gastos por caja o prorrateados, para
 * que la pantalla de Gastos y el panel muestren siempre lo mismo.
 */
export function useExpenseView(): [ExpenseView, (v: ExpenseView) => void] {
  const [view, setView] = useState<ExpenseView>(() => {
    try {
      return localStorage.getItem(CLAVE) === 'prorrateado' ? 'prorrateado' : 'caja'
    } catch {
      return 'caja'
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, view)
    } catch {
      // Si el navegador no deja guardar, se sigue usando la vista en memoria.
    }
  }, [view])

  return [view, setView]
}
