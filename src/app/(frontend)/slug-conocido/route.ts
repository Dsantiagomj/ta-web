import type { NextRequest } from 'next/server'

import { sameSecret } from '@/lib/http/same-secret'
import { answerLookup, lookupToken } from '@/lib/redirects/known-slugs'
import { refreshSlugSnapshot } from '@/lib/redirects/slug-snapshot'

import { loadSlugLookup } from '../site-data'

// Solo la llama el proxy (src/proxy.ts) para las direcciones de primer nivel, cuando no tiene una
// copia al día de la lista (src/lib/redirects/slug-snapshot.ts): dice si /<slug> tiene algo que
// enseñar y, si Torre cambió su dirección, a cuál lleva, y deja la copia para las siguientes. Lee
// la lista en caché, así que no toca la base salvo al caducar la etiqueta de las páginas, y la
// respuesta no se guarda en ningún sitio.
export async function GET(request: NextRequest) {
  // Solo el proxy de la aplicación, que lleva la contraseña (lookupToken), recibe respuesta.
  if (!sameSecret(request.headers.get('x-slug-lookup'), lookupToken(process.env))) {
    return new Response(null, { status: 404 })
  }
  const slug = request.nextUrl.searchParams.get('slug') ?? ''
  return Response.json(answerLookup(await refreshSlugSnapshot(loadSlugLookup), slug), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
