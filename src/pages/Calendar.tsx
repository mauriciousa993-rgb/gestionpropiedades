import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, Modal, Spinner } from '../components/ui'
import { listPayments, listProperties, listRooms, listTenants } from '../data/api'
import {
  currentPeriod,
  effectivePayDay,
  formatMoney,
  formatPeriod,
  monthGrid,
  shiftPeriod,
} from '../lib/format'
import type { Payment, Property, Room, Tenant } from '../lib/types'

// Lo que le toca pagar a un inquilino en un mes, y cómo va ese cobro.
interface DueEntry {
  tenant: Tenant
  day: number
  place: string
  amount: number
  payment: Payment | undefined
  state: 'pagado' | 'parcial' | 'pendiente' | 'sin-generar'
}

const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export default function Calendar() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState(currentPeriod())
  const [dayOpen, setDayOpen] = useState<number | null>(null)

  useEffect(() => {
    Promise.all([listTenants(), listRooms(), listProperties(), listPayments()])
      .then(([t, r, p, pay]) => {
        setTenants(t)
        setRooms(r)
        setProperties(p)
        setPayments(pay)
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false))
  }, [])

  // Un apunte por inquilino activo, colocado en su día de pago de este mes.
  const entries = useMemo<DueEntry[]>(() => {
    const delMes = payments.filter((p) => p.period === period)
    return tenants
      .filter((t) => t.status === 'activo')
      .map((t) => {
        const room = t.room_id ? rooms.find((r) => r.id === t.room_id) : undefined
        const property = t.property_id
          ? properties.find((p) => p.id === t.property_id)
          : undefined
        const ocupantes = room
          ? tenants.filter((x) => x.room_id === room.id && x.status === 'activo').length || 1
          : 1
        const base = room ? Number(room.monthly_rent ?? 0) : Number(property?.monthly_rent ?? 0)
        const payment = delMes.find((p) => p.tenant_id === t.id)
        // Si el cobro ya existe mandan sus importes; si no, lo estimamos.
        const amount = payment ? Number(payment.amount_due) : base / ocupantes
        const state: DueEntry['state'] = !payment
          ? 'sin-generar'
          : payment.status === 'pagado'
            ? 'pagado'
            : payment.status === 'parcial'
              ? 'parcial'
              : 'pendiente'
        return {
          tenant: t,
          day: effectivePayDay(period, t.payment_day),
          place: [property?.name, room?.name].filter(Boolean).join(' · ') || 'Sin asignar',
          amount,
          payment,
          state,
        }
      })
      .sort((a, b) => a.day - b.day || a.tenant.full_name.localeCompare(b.tenant.full_name))
  }, [tenants, rooms, properties, payments, period])

  const byDay = useMemo(() => {
    const map = new Map<number, DueEntry[]>()
    for (const e of entries) {
      const list = map.get(e.day)
      if (list) list.push(e)
      else map.set(e.day, [e])
    }
    return map
  }, [entries])

  const totals = useMemo(() => {
    const previsto = entries.reduce((s, e) => s + e.amount, 0)
    const cobrado = entries.reduce((s, e) => s + Number(e.payment?.amount_paid ?? 0), 0)
    return { previsto, cobrado, pendiente: previsto - cobrado }
  }, [entries])

  const esMesActual = period === currentPeriod()
  const diaDeHoy = new Date().getDate()

  if (loading) return <Spinner label="Cargando calendario…" />
  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-red-700">{error}</p>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Calendario de cobros</h1>
          <p className="text-sm text-gray-500">Qué día paga cada inquilino y cómo va el mes.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setPeriod(shiftPeriod(period, -1))}>
            ←
          </Button>
          <span className="min-w-36 text-center font-semibold text-ink-900">
            {formatPeriod(period)}
          </span>
          <Button variant="secondary" onClick={() => setPeriod(shiftPeriod(period, 1))}>
            →
          </Button>
          {!esMesActual && (
            <Button variant="ghost" onClick={() => setPeriod(currentPeriod())}>
              Hoy
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Previsto
          </div>
          <div className="mt-2 text-xl font-bold text-ink-900">
            {formatMoney(totals.previsto)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-gray-500">Cobrado</div>
          <div className="mt-2 text-xl font-bold text-green-600">
            {formatMoney(totals.cobrado)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Pendiente
          </div>
          <div className="mt-2 text-xl font-bold text-amber-600">
            {formatMoney(totals.pendiente)}
          </div>
        </Card>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          icon="🗓"
          title="Sin inquilinos activos"
          description="Cuando tengas inquilinos activos verás aquí en qué día del mes paga cada uno."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50">
            {DIAS.map((d) => (
              <div
                key={d}
                className="px-2 py-2 text-center text-xs font-semibold uppercase text-gray-500"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthGrid(period)
              .flat()
              .map((day, i) => {
                const lista = day ? (byDay.get(day) ?? []) : []
                const esHoy = esMesActual && day === diaDeHoy
                return (
                  <div
                    key={i}
                    onClick={() => day && lista.length > 0 && setDayOpen(day)}
                    className={[
                      'min-h-24 border-b border-r border-gray-100 p-1.5',
                      day ? '' : 'bg-gray-50/60',
                      lista.length > 0 ? 'cursor-pointer hover:bg-brand-50' : '',
                    ].join(' ')}
                  >
                    {day && (
                      <>
                        <div
                          className={[
                            'mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                            esHoy ? 'bg-brand-500 text-white' : 'text-gray-500',
                          ].join(' ')}
                        >
                          {day}
                        </div>
                        <div className="space-y-0.5">
                          {lista.slice(0, 3).map((e) => (
                            <div
                              key={e.tenant.id}
                              title={e.tenant.full_name + ' · ' + formatMoney(e.amount)}
                              className={
                                'truncate rounded px-1 py-0.5 text-[11px] leading-tight ' +
                                chipClass(e.state)
                              }
                            >
                              {e.tenant.full_name}
                            </div>
                          ))}
                          {lista.length > 3 && (
                            <div className="px-1 text-[11px] font-medium text-gray-500">
                              +{lista.length - 3} más
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-gray-500">
        <Leyenda className="bg-green-100 ring-green-300">Pagado</Leyenda>
        <Leyenda className="bg-amber-100 ring-amber-300">Parcial</Leyenda>
        <Leyenda className="bg-red-100 ring-red-300">Pendiente</Leyenda>
        <Leyenda className="bg-gray-100 ring-gray-300">Cobro sin generar</Leyenda>
      </div>

      {dayOpen != null && (
        <DayModal
          period={period}
          day={dayOpen}
          entries={byDay.get(dayOpen) ?? []}
          onClose={() => setDayOpen(null)}
        />
      )}
    </div>
  )
}

function Leyenda({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={'h-3 w-3 rounded ring-1 ' + className} />
      {children}
    </span>
  )
}

function chipClass(state: DueEntry['state']): string {
  switch (state) {
    case 'pagado':
      return 'bg-green-100 text-green-800'
    case 'parcial':
      return 'bg-amber-100 text-amber-800'
    case 'pendiente':
      return 'bg-red-100 text-red-800'
    default:
      return 'bg-gray-100 text-gray-600'
  }
}

function estadoBadge(state: DueEntry['state']) {
  switch (state) {
    case 'pagado':
      return { label: 'Pagado', tone: 'green' as const }
    case 'parcial':
      return { label: 'Parcial', tone: 'amber' as const }
    case 'pendiente':
      return { label: 'Pendiente', tone: 'red' as const }
    default:
      return { label: 'Sin generar', tone: 'gray' as const }
  }
}

/* ---------- Detalle de un día ---------- */
function DayModal({
  period,
  day,
  entries,
  onClose,
}: {
  period: string
  day: number
  entries: DueEntry[]
  onClose: () => void
}) {
  const total = entries.reduce((s, e) => s + e.amount, 0)
  return (
    <Modal open onClose={onClose} title={`${day} de ${formatPeriod(period)}`}>
      <div className="divide-y divide-gray-100">
        {entries.map((e) => {
          const badge = estadoBadge(e.state)
          return (
            <div key={e.tenant.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="truncate font-medium text-ink-900">{e.tenant.full_name}</div>
                <div className="truncate text-xs text-gray-500">{e.place}</div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-semibold text-ink-900">{formatMoney(e.amount)}</span>
                <Badge tone={badge.tone}>{badge.label}</Badge>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex justify-between border-t border-gray-100 pt-3 text-sm">
        <span className="text-gray-500">
          {entries.length} {entries.length === 1 ? 'cobro' : 'cobros'}
        </span>
        <span className="font-bold text-ink-900">{formatMoney(total)}</span>
      </div>
    </Modal>
  )
}
