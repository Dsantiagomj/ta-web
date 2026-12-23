import type { Browser } from '@playwright/test'

import { newClient } from './cuentas-api'
import { signedInBrowser } from './cuentas-personaje'
import { grantPremium } from './cuentas-premium'

type Playwright = Parameters<typeof newClient>[0]

/** Lo que se busca: una misión de la semilla, salvo que se diga otra cosa. */
export type NewPost = {
  kind?: 'dungeon' | 'quest' | 'step'
  ref: string
  level?: number
  needed?: number
  body?: string
}

/** Los anuncios que publicó la prueba en marcha. */
const published: { id: string; cookie: string }[] = []

/** Borra lo que publicó la prueba: la base se comparte, y un reintento lo contaría otra vez. */
export async function removePublished(playwright: Playwright): Promise<void> {
  for (const { id, cookie } of published.splice(0)) {
    const client = await newClient(playwright, { cookie })
    await client.delete(`/api/tablero/${id}`)
    await client.dispose()
  }
}

/** Una cuenta con Premium que publica por la API; devuelve el id de su anuncio y su cookie. */
export async function publish(
  playwright: Playwright,
  browser: Browser,
  character: Record<string, unknown>,
  { kind = 'quest', ref, level = 200, needed = 2, body = 'Voy con dos amigos.' }: NewPost,
): Promise<{ id: string; cookie: string }> {
  const { context, email, cookie } = await signedInBrowser(playwright, browser, { character })
  await context.close()
  await grantPremium(email)
  const client = await newClient(playwright, { cookie })
  const response = await client.post('/api/tablero', { data: { kind, ref, level, needed, body } })
  const data = (await response.json()) as { id: string }
  await client.dispose()
  if (response.status() !== 201) throw new Error(`No se publicó: ${response.status()}`)
  published.push({ id: data.id, cookie })
  return { id: data.id, cookie }
}
