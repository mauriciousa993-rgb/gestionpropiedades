import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Button, Card, EmptyState, Spinner } from '../components/ui'
import PropertyFormModal from '../components/PropertyFormModal'
import { listProperties, listRooms, listTenants } from '../data/api'
import { formatMoney } from '../lib/format'
import { estimatedIncome, occupiedIncome, portfolioIncome } from '../lib/income'
import type { Property, Room, Tenant } from '../lib/types'

export default function Properties() {
  const [properties, setProperties] = useState<Property[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  async function load() {
    try {
      const [p, r, t] = await Promise.all([listProperties(), listRooms(), listTenants()])
      setProperties(p)
      setRooms(r)
      setTenants(t)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  // Ocupación por propiedad
  const occupancy = useMemo(() => {
    const map = new Map<string, { total: number; occupied: number }>()
    for (const prop of properties) {
      if (prop.rental_type === 'habitaciones') {
        const propRooms = rooms.filter((r) => r.property_id === prop.id)
        const occupied = propRooms.filter((r) =>
          tenants.some((t) => t.room_id === r.id && t.status === 'activo'),
        ).length
        map.set(prop.id, { total: propRooms.length, occupied })
      } else {
        const occupied = tenants.some(
          (t) => t.property_id === prop.id && !t.room_id && t.status === 'activo',
        )
        map.set(prop.id, { total: 1, occupied: occupied ? 1 : 0 })
      }
    }
    return map
  }, [properties, rooms, tenants])

  const totals = useMemo(
    () => portfolioIncome(properties, rooms, tenants),
    [properties, rooms, tenants],
  )

  if (loading) return <Spinner label="Cargando propiedades…" />
  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-red-700">{error}</p>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Propiedades</h1>
          <p className="text-sm text-gray-500">
            {properties.length > 0
              ? `Ingreso estimado ${formatMoney(totals.estimated)}/mes · ocupado ahora ${formatMoney(totals.occupied)}/mes`
              : 'Todas tus propiedades en un solo lugar.'}
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>+ Nueva propiedad</Button>
      </div>

      {properties.length === 0 ? (
        <EmptyState
          icon="🏠"
          title="Aún no tienes propiedades"
          description="Añade tu primer piso o casa para empezar a gestionarlo."
          action={<Button onClick={() => setModalOpen(true)}>+ Añadir propiedad</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((prop) => {
            const occ = occupancy.get(prop.id) ?? { total: 0, occupied: 0 }
            const estado = occupancyStatus(occ.total, occ.occupied)
            const estimado = estimatedIncome(prop, rooms)
            const ocupado = occupiedIncome(prop, rooms, tenants)
            return (
              <Link key={prop.id} to={`/propiedades/${prop.id}`}>
                <Card className="h-full p-5 transition-shadow hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-ink-900">{prop.name}</h3>
                    <Badge tone={estado.tone}>{estado.label}</Badge>
                  </div>
                  {prop.address && (
                    <p className="mt-1 text-sm text-gray-500">{prop.address}</p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                    <span>🛏 {prop.bedrooms} hab.</span>
                    <span>🚿 {prop.bathrooms} baños</span>
                    <span>
                      {prop.rental_type === 'habitaciones'
                        ? '🔑 Por habitaciones'
                        : '🔑 Completa'}
                    </span>
                  </div>
                  <div className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-sm">
                    <div className="flex items-baseline justify-between">
                      <span className="text-gray-500">Ingreso estimado</span>
                      <span className="font-semibold text-ink-900">
                        {formatMoney(estimado)}
                        <span className="font-normal text-gray-500">/mes</span>
                      </span>
                    </div>
                    {ocupado < estimado && (
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-gray-400">Ocupado ahora</span>
                        <span className="font-medium text-amber-600">
                          {formatMoney(ocupado)}/mes
                        </span>
                      </div>
                    )}
                    {prop.rental_type === 'habitaciones' && (
                      <p className="pt-1 text-xs text-gray-400">
                        {occ.occupied} de {occ.total} habitaciones ocupadas
                      </p>
                    )}
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}

      <PropertyFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false)
          void load()
        }}
      />
    </div>
  )
}

function occupancyStatus(total: number, occupied: number) {
  if (total === 0) return { label: 'Sin habitaciones', tone: 'gray' as const }
  if (occupied === 0) return { label: 'Libre', tone: 'blue' as const }
  if (occupied === total) return { label: 'Ocupada', tone: 'green' as const }
  return { label: 'Parcial', tone: 'amber' as const }
}
