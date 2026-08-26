// Cálculo de ingresos por alquiler a partir de las propiedades y sus habitaciones.

import type { Property, Room, Tenant } from './types'

// Los numéricos de Postgres pueden llegar como cadena, así que normalizamos.
function num(value: number | string | null | undefined): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

// Lo que entraría al mes con la propiedad alquilada al completo, esté o no
// ocupada ahora mismo. Es el techo: sirve para ver cuánto se está dejando de
// ingresar por las habitaciones vacías.
export function estimatedIncome(property: Property, rooms: Room[]): number {
  if (property.rental_type !== 'habitaciones') return num(property.monthly_rent)
  return rooms
    .filter((r) => r.property_id === property.id)
    .reduce((sum, r) => sum + num(r.monthly_rent), 0)
}

// Lo que entraría al mes contando solo lo que está ocupado por un inquilino
// activo. La diferencia con el estimado es el coste de las vacantes.
export function occupiedIncome(
  property: Property,
  rooms: Room[],
  tenants: Tenant[],
): number {
  if (property.rental_type !== 'habitaciones') {
    const ocupada = tenants.some(
      (t) => t.property_id === property.id && !t.room_id && t.status === 'activo',
    )
    return ocupada ? num(property.monthly_rent) : 0
  }
  return rooms
    .filter((r) => r.property_id === property.id)
    .filter((r) => tenants.some((t) => t.room_id === r.id && t.status === 'activo'))
    .reduce((sum, r) => sum + num(r.monthly_rent), 0)
}

// Totales de toda la cartera.
export function portfolioIncome(
  properties: Property[],
  rooms: Room[],
  tenants: Tenant[],
): { estimated: number; occupied: number } {
  return properties.reduce(
    (acc, p) => ({
      estimated: acc.estimated + estimatedIncome(p, rooms),
      occupied: acc.occupied + occupiedIncome(p, rooms, tenants),
    }),
    { estimated: 0, occupied: 0 },
  )
}
