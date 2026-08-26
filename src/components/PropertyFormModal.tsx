import { useEffect, useState, type FormEvent } from 'react'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'
import { createProperty, updateProperty } from '../data/api'
import type { Property, RentalType } from '../lib/types'

// Mismo formulario para crear y para editar: si llega `property` se edita esa,
// si no se crea una nueva.
export default function PropertyFormModal({
  open,
  property,
  onClose,
  onSaved,
}: {
  open: boolean
  property?: Property | null
  onClose: () => void
  onSaved: () => void
}) {
  const editing = Boolean(property)

  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [rentalType, setRentalType] = useState<RentalType>('completa')
  const [bedrooms, setBedrooms] = useState('0')
  const [bathrooms, setBathrooms] = useState('0')
  const [rent, setRent] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Al abrir, cargamos los datos de la propiedad que se edita (o los vaciamos
  // para una nueva). Así el formulario nunca arrastra lo de la vez anterior.
  useEffect(() => {
    if (!open) return
    setName(property?.name ?? '')
    setAddress(property?.address ?? '')
    setRentalType(property?.rental_type ?? 'completa')
    setBedrooms(String(property?.bedrooms ?? 0))
    setBathrooms(String(property?.bathrooms ?? 0))
    setRent(property?.monthly_rent != null ? String(property.monthly_rent) : '')
    setNotes(property?.notes ?? '')
    setErr(null)
  }, [open, property])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setErr(null)
    const values = {
      name: name.trim(),
      address: address.trim() || null,
      rental_type: rentalType,
      bedrooms: Number(bedrooms) || 0,
      bathrooms: Number(bathrooms) || 0,
      // El alquiler del piso entero solo aplica al alquiler completo; por
      // habitaciones el importe vive en cada habitación.
      monthly_rent: rentalType === 'completa' && rent ? Number(rent) : null,
      notes: notes.trim() || null,
    }
    try {
      if (property) await updateProperty(property.id, values)
      else await createProperty(values)
      onSaved()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar propiedad' : 'Nueva propiedad'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Cancelar
          </Button>
          <Button form="form-propiedad" type="submit" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <form id="form-propiedad" onSubmit={onSubmit} className="space-y-4">
        <Field label="Nombre">
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Piso Calle Mayor 12"
          />
        </Field>
        <Field label="Dirección">
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Calle, número, ciudad"
          />
        </Field>
        <Field
          label="Tipo de alquiler"
          hint={
            editing && property?.rental_type === 'habitaciones'
              ? 'Si lo cambias a completa, las habitaciones se conservan pero dejan de contar para el ingreso estimado.'
              : undefined
          }
        >
          <Select
            value={rentalType}
            onChange={(e) => setRentalType(e.target.value as RentalType)}
          >
            <option value="completa">Completa (todo el piso a un inquilino)</option>
            <option value="habitaciones">Por habitaciones</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Habitaciones">
            <Input
              type="number"
              min={0}
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
            />
          </Field>
          <Field label="Baños">
            <Input
              type="number"
              min={0}
              value={bathrooms}
              onChange={(e) => setBathrooms(e.target.value)}
            />
          </Field>
        </div>
        {rentalType === 'completa' && (
          <Field label="Alquiler mensual (€)">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={rent}
              onChange={(e) => setRent(e.target.value)}
              placeholder="Ej. 800"
            />
          </Field>
        )}
        <Field label="Notas">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Cualquier detalle que quieras recordar"
          />
        </Field>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </form>
    </Modal>
  )
}
