import type { NextRequest } from 'next/server'

import { lookupToken } from '@/lib/redirects/known-slugs'

import { loadKnownSlugs } from '../site-data'

// Solo la llama el proxy (src/proxy.ts) para las direcciones de primer nivel: dice si /<slug>
// tiene algo que enseñar. Lee la lista en caché, así que no toca la base salvo al caducar la
// etiqueta de las páginas, y no se guarda en ningún sitio.
export async function GET(request: NextRequest) {
  // Solo el proxy de la aplicación, que lleva la contraseña (lookupToken), recibe respuesta.
  if (request.headers.get('x-slug-lookup') !== lookupToken(process.env)) {
    return new Response(null, { status: 404 })
  }
  const slug = request.nextUrl.searchParams.get('slug') ?? ''
  const known = new Set(await loadKnownSlugs())
  return Response.json({ known: known.has(slug) }, { headers: { 'Cache-Control': 'no-store' } })
}
