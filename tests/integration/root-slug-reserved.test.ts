import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { guideStrings } from '@/lib/guides/strings'

import { startPayload } from './payload'

// Las rutas de primer nivel son de sus páginas, no de un documento (AUTH-9): ninguna guía ni
// página de la raíz puede llamarse como las de las cuentas de miembros, que llegan después.
let payload: Payload

// Si una regla fallara, el documento creado se borra para no ensuciar las demás pruebas.
const RESERVED = ['entrar', 'cuenta', 'premium', 'compacto', 'sistema', 'novedades', 'juegos']

async function cleanUp() {
  for (const collection of ['quest-guides', 'pages'] as const) {
    await payload.delete({ collection, where: { slug: { in: RESERVED } }, overrideAccess: true })
  }
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

async function createdWith(collection: 'quest-guides' | 'pages', slug: string) {
  return payload
    .create({
      collection,
      data: { title: 'Prueba de ruta reservada', slug, state: 'published' } as never,
    })
    .then(
      () => null,
      (error: Error) => error,
    )
}

describe('slugs reservados en las colecciones de la raíz', () => {
  for (const slug of ['entrar', 'cuenta', 'premium', 'compacto', 'novedades', 'juegos']) {
    it(`una guía y una página con el slug «${slug}» se rechazan`, async () => {
      for (const collection of ['quest-guides', 'pages'] as const) {
        const error = await createdWith(collection, slug)
        expect(error, `${collection} ${slug}`).not.toBeNull()
        expect(JSON.stringify((error as { data?: unknown }).data)).toContain(
          guideStrings.admin.slugReserved(slug),
        )
      }
    })
  }

  it('una ruta reservada de antes se sigue rechazando', async () => {
    const error = await createdWith('quest-guides', 'sistema')
    expect(error).not.toBeNull()
    expect(JSON.stringify((error as { data?: unknown }).data)).toContain(
      guideStrings.admin.slugReserved('sistema'),
    )
  })
})
