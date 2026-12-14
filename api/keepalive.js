// Mantiene despierto el proyecto de Supabase.
//
// El plan gratis de Supabase pausa los proyectos tras ~7 días sin actividad.
// Vercel ejecuta esta función una vez al día (ver "crons" en vercel.json) y
// hace una consulta mínima a la base de datos, lo que cuenta como actividad.
//
// La consulta usa la clave anon: el RLS devuelve 0 filas, pero la petición
// llega igualmente a Postgres, que es lo que importa.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Las variables VITE_* viven en .env.production (se usan al compilar el
// front). Si no están definidas también en Vercel, las leemos de ese fichero,
// que se incluye en la función mediante "includeFiles" en vercel.json.
function getConfig() {
  let url = process.env.VITE_SUPABASE_URL
  let key = process.env.VITE_SUPABASE_ANON_KEY
  if (url && key) return { url, key }

  try {
    const text = readFileSync(join(process.cwd(), '.env.production'), 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (!match) continue
      const value = match[2].replace(/^["']|["']$/g, '')
      if (match[1] === 'VITE_SUPABASE_URL') url ||= value
      if (match[1] === 'VITE_SUPABASE_ANON_KEY') key ||= value
    }
  } catch {
    // Sin fichero: se informa abajo.
  }
  return { url, key }
}

export default async function handler(req, res) {
  // Si se define CRON_SECRET en Vercel, solo el cron puede llamar a la función.
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false, error: 'No autorizado' })
  }

  const { url, key } = getConfig()
  if (!url || !key) {
    return res
      .status(500)
      .json({ ok: false, error: 'Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY' })
  }

  try {
    const response = await fetch(`${url}/rest/v1/properties?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    const ok = response.ok
    console.log(`[keepalive] Supabase respondió ${response.status}`)
    return res.status(ok ? 200 : 502).json({ ok, status: response.status })
  } catch (error) {
    console.error('[keepalive] Error al contactar Supabase:', error)
    return res.status(502).json({ ok: false, error: String(error) })
  }
}
