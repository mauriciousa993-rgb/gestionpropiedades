import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Spinner,
  Textarea,
} from '../components/ui'
import { useAuth } from '../context/AuthContext'
import {
  createExpense,
  deleteExpense,
  listExpenses,
  listProperties,
  receiptSignedUrl,
  uploadReceipt,
} from '../data/api'
import { currentPeriod, formatDate, formatMoney, formatPeriod, shiftPeriod } from '../lib/format'
import {
  EXPENSE_VIEW_LABEL,
  coverageLabel,
  expensesInPeriod,
  monthlyShare,
  totalInPeriod,
  type ExpenseView,
} from '../lib/expenses'
import { useExpenseView } from '../lib/useExpenseView'
import type { Expense, ExpenseCategory, ExpenseRecurrence, Property } from '../lib/types'

const CATEGORY: Record<ExpenseCategory, { label: string; icon: string }> = {
  reparacion: { label: 'Reparación', icon: '🔧' },
  suministros: { label: 'Suministros', icon: '🔌' },
  impuestos: { label: 'Impuestos', icon: '🏛️' },
  seguro: { label: 'Seguro', icon: '🛡️' },
  comunidad: { label: 'Comunidad', icon: '🏢' },
  limpieza: { label: 'Limpieza', icon: '🧹' },
  hipoteca: { label: 'Hipoteca', icon: '🏦' },
  otro: { label: 'Otro', icon: '🧾' },
}

export default function Expenses() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState(currentPeriod())
  const [creating, setCreating] = useState(false)
  const [view, setView] = useExpenseView()

  async function load() {
    try {
      const [e, p] = await Promise.all([listExpenses(), listProperties()])
      setExpenses(e)
      setProperties(p)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const propById = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties])
  // Cada elemento trae el gasto y lo que le toca a este mes segun la vista.
  const items = useMemo(
    () => expensesInPeriod(expenses, period, view),
    [expenses, period, view],
  )
  const total = useMemo(() => totalInPeriod(expenses, period, view), [expenses, period, view])
  const byProperty = useMemo(() => {
    const map = new Map<string, number>()
    for (const { expense, amount } of items) {
      const key = expense.property_id ?? 'general'
      map.set(key, (map.get(key) ?? 0) + amount)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [items])
  const anualesDelMes = useMemo(
    () => items.filter(({ expense }) => expense.recurrence === 'anual').length,
    [items],
  )

  async function onDelete(e: Expense) {
    if (!confirm('¿Eliminar este gasto?')) return
    await deleteExpense(e.id)
    void load()
  }

  if (loading) return <Spinner label="Cargando gastos…" />
  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-red-700">{error}</p>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Gastos</h1>
          <p className="text-sm text-gray-500">
            Costes de cada propiedad: reparaciones, impuestos, seguros…
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ViewToggle value={view} onChange={setView} />
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          />
          <Button onClick={() => setCreating(true)}>+ Nuevo gasto</Button>
        </div>
      </div>

      {view === 'prorrateado' && anualesDelMes > 0 && (
        <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
          Los gastos anuales aparecen repartidos: cada mes carga solo la parte que le toca.
          Cambia a «{EXPENSE_VIEW_LABEL.caja}» para ver el mes en que salió el dinero.
        </p>
      )}

      {/* Resumen del mes */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Total gastado en {formatPeriod(period)}
          </div>
          <div className="mt-2 text-2xl font-bold text-red-600">{formatMoney(total)}</div>
        </Card>
        <Card className="p-4">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
            Por propiedad
          </div>
          {byProperty.length === 0 ? (
            <p className="text-sm text-gray-400">Sin gastos este mes.</p>
          ) : (
            <div className="space-y-1 text-sm">
              {byProperty.map(([key, amount]) => (
                <div key={key} className="flex justify-between">
                  <span className="text-gray-600">
                    {key === 'general' ? 'General' : propById.get(key)?.name ?? 'Propiedad'}
                  </span>
                  <span className="font-medium text-ink-900">{formatMoney(amount)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Lista */}
      {items.length === 0 ? (
        <EmptyState
          icon="🧾"
          title={`Sin gastos en ${formatPeriod(period)}`}
          description="Registra un gasto para llevar el control de los costes de tus propiedades."
          action={<Button onClick={() => setCreating(true)}>+ Nuevo gasto</Button>}
        />
      ) : (
        <Card className="divide-y divide-gray-100">
          {items.map(({ expense: e, amount }) => {
            const meta = CATEGORY[e.category]
            const prop = e.property_id ? propById.get(e.property_id) : undefined
            const esAnual = e.recurrence === 'anual'
            return (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-start gap-3">
                  <span className="text-xl">{meta.icon}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-medium text-ink-900">
                      <span>
                        {meta.label}
                        {e.description ? ` · ${e.description}` : ''}
                      </span>
                      {esAnual && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          Anual
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      {prop?.name ?? 'General'} · {formatDate(e.expense_date)}
                      {esAnual && ` · ${coverageLabel(e)}`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-semibold text-ink-900">{formatMoney(amount)}</div>
                    {esAnual && view === 'prorrateado' && (
                      <div className="text-xs text-gray-500">
                        de {formatMoney(e.amount)} al año
                      </div>
                    )}
                    {esAnual && view === 'caja' && (
                      <div className="text-xs text-gray-500">
                        {formatMoney(monthlyShare(e))} al mes
                      </div>
                    )}
                  </div>
                  {e.receipt_url && <ReceiptLink path={e.receipt_url} />}
                  <button
                    onClick={() => onDelete(e)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )
          })}
        </Card>
      )}

      {creating && (
        <NewExpenseModal
          properties={properties}
          defaultPeriod={period}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false)
            void load()
          }}
        />
      )}
    </div>
  )
}

// 'AAAA-MM' -> 'AAAA-MM-DD' con el último día de ese mes.
function ultimoDiaDelMes(period: string): string {
  const [y, m] = period.split('-').map(Number)
  const dia = new Date(y, m, 0).getDate()
  return `${period}-${String(dia).padStart(2, '0')}`
}

function ViewToggle({
  value,
  onChange,
}: {
  value: ExpenseView
  onChange: (v: ExpenseView) => void
}) {
  const opciones: ExpenseView[] = ['caja', 'prorrateado']
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-gray-300 bg-white">
      {opciones.map((opcion) => (
        <button
          key={opcion}
          type="button"
          onClick={() => onChange(opcion)}
          title={
            opcion === 'caja'
              ? 'Cada gasto cae en el mes en que lo pagaste'
              : 'Los gastos anuales se reparten entre los meses que cubren'
          }
          className={
            'px-3 py-2 text-sm transition ' +
            (value === opcion
              ? 'bg-brand-600 font-medium text-white'
              : 'text-gray-600 hover:bg-gray-50')
          }
        >
          {EXPENSE_VIEW_LABEL[opcion]}
        </button>
      ))}
    </div>
  )
}

function ReceiptLink({ path }: { path: string }) {
  const [loading, setLoading] = useState(false)
  async function open() {
    setLoading(true)
    const url = await receiptSignedUrl(path)
    setLoading(false)
    if (url) window.open(url, '_blank', 'noopener')
    else alert('No se pudo abrir la factura.')
  }
  return (
    <button
      onClick={open}
      disabled={loading}
      className="text-sm font-medium text-brand-600 hover:underline disabled:opacity-50"
    >
      {loading ? '…' : '📷 Factura'}
    </button>
  )
}

function NewExpenseModal({
  properties,
  defaultPeriod,
  onClose,
  onSaved,
}: {
  properties: Property[]
  defaultPeriod: string
  onClose: () => void
  onSaved: () => void
}) {
  const { session } = useAuth()
  const [propertyId, setPropertyId] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('reparacion')
  const [period, setPeriod] = useState(defaultPeriod)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [recurrence, setRecurrence] = useState<ExpenseRecurrence>('unico')
  // Por defecto un gasto anual cubre los 12 meses que arrancan en el mes del pago.
  const [coversFrom, setCoversFrom] = useState(defaultPeriod)
  const [coversTo, setCoversTo] = useState(shiftPeriod(defaultPeriod, 11))

  const esAnual = recurrence === 'anual'
  const importe = Number(amount) || 0
  const mesesCubiertos = useMemo(() => {
    if (!esAnual) return 1
    const [ya, ma] = coversFrom.split('-').map(Number)
    const [yb, mb] = coversTo.split('-').map(Number)
    if (!ya || !ma || !yb || !mb) return 0
    return yb * 12 + mb - (ya * 12 + ma) + 1
  }, [esAnual, coversFrom, coversTo])

  // Si cambia el mes de pago, se recoloca la cobertura para no dejarla descuadrada.
  function cambiarMes(nuevo: string) {
    setPeriod(nuevo)
    setCoversFrom(nuevo)
    setCoversTo(shiftPeriod(nuevo, 11))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (esAnual && mesesCubiertos < 1) {
      setErr('El mes final de la cobertura no puede ser anterior al inicial.')
      return
    }
    setSaving(true)
    setErr(null)
    try {
      let receiptPath: string | null = null
      if (file && session) receiptPath = await uploadReceipt(file, session.user.id)
      await createExpense({
        property_id: propertyId || null,
        category,
        period,
        expense_date: date || null,
        recurrence,
        // Se guarda el primer día del mes inicial y el último del mes final.
        covers_from: esAnual ? `${coversFrom}-01` : null,
        covers_to: esAnual ? ultimoDiaDelMes(coversTo) : null,
        amount: importe,
        description: description.trim() || null,
        receipt_url: receiptPath,
      })
      onSaved()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Nuevo gasto"
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button form="form-gasto" type="submit" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <form id="form-gasto" onSubmit={onSubmit} className="space-y-4">
        <Field label="Propiedad">
          <Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
            <option value="">General (sin propiedad concreta)</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Tipo de gasto">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            >
              {Object.entries(CATEGORY).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.icon} {v.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Importe (€)">
            <Input
              type="number"
              min={0}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Ej. 120"
            />
          </Field>
        </div>
        <Field label="¿Cada cuánto se paga?">
          <Select
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as ExpenseRecurrence)}
          >
            <option value="unico">Puntual (se paga una vez)</option>
            <option value="anual">Anual (se paga una vez y cubre todo el año)</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={esAnual ? 'Mes en que se paga' : 'Mes'}>
            <Input
              type="month"
              required
              value={period}
              onChange={(e) => cambiarMes(e.target.value)}
            />
          </Field>
          <Field label="Fecha del gasto">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {esAnual && (
          <div className="space-y-3 rounded-lg bg-amber-50 p-3">
            <p className="text-xs text-amber-800">
              Indica el periodo que cubre el pago. El gasto se guarda una sola vez; en los
              informes podrás verlo entero en el mes que lo pagaste o repartido entre estos meses.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Cubre desde">
                <Input
                  type="month"
                  required
                  value={coversFrom}
                  onChange={(e) => setCoversFrom(e.target.value)}
                />
              </Field>
              <Field label="Cubre hasta">
                <Input
                  type="month"
                  required
                  value={coversTo}
                  onChange={(e) => setCoversTo(e.target.value)}
                />
              </Field>
            </div>
            <p className="text-sm font-medium text-amber-900">
              {mesesCubiertos > 0
                ? `${mesesCubiertos} ${mesesCubiertos === 1 ? 'mes' : 'meses'} · ${formatMoney(
                    importe / mesesCubiertos,
                  )} al mes`
                : 'El mes final no puede ser anterior al inicial.'}
            </p>
          </div>
        )}
        <Field label="Descripción (opcional)">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ej. Cambio de grifo del baño"
          />
        </Field>
        <Field label="Foto de la factura (opcional)">
          <Input
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </form>
    </Modal>
  )
}
