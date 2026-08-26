import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Input } from '../components/ui'

// El registro está cerrado: las cuentas se crean desde el panel de Supabase
// (Authentication → Users → Add user). Aquí solo se entra.
export default function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error } = await signIn(email.trim(), password)
    setLoading(false)
    if (error) setError(error)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-900 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500 text-2xl font-bold text-ink-900">
            RP
          </span>
          <h1 className="mt-4 text-2xl font-bold text-white">Gestión de Propiedades</h1>
          <p className="mt-1 text-sm text-brand-200">Entra a tu cuenta</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-white p-6 shadow-xl">
          <Field label="Correo electrónico">
            <Input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
            />
          </Field>
          <Field label="Contraseña">
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </Field>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Un momento…' : 'Entrar'}
          </Button>

          <p className="text-center text-xs text-gray-500">
            ¿Necesitas acceso? Pide una cuenta al administrador.
          </p>
        </form>
      </div>
    </div>
  )
}
