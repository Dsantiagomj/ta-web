import type { APIRequestContext, Browser, BrowserContext, Page } from '@playwright/test'
import pg from 'pg'

import { E2E_DATABASE_URL } from '../../../src/lib/db/dev-database.ts'
import { newClient } from './cuentas-api'
import { signedInBrowser } from './cuentas-personaje'
import { grantPremium } from './cuentas-premium'

type Playwright = Parameters<typeof newClient>[0]

export type Trader = {
  context: BrowserContext
  page: Page
  /** Su sesión por la API, para lo que otra prueba ya comprueba en pantalla. */
  api: APIRequestContext
  profile: string
}

/** Los correos de quienes creó la prueba en marcha. */
const created: string[] = []

/** Una cuenta con las almas de `souls` (id → cuántas) en su lista del Ocre. */
export async function trader(
  playwright: Playwright,
  browser: Browser,
  {
    character,
    souls = {},
    premium = true,
    listed = premium,
    serviceWorkers,
  }: {
    character: { name: string; server: string; gender: string; breedId: number }
    souls?: Record<number, number>
    premium?: boolean
    /** Ofrece ya sus repetidas. */
    listed?: boolean
    serviceWorkers?: 'allow' | 'block'
  },
): Promise<Trader> {
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser, {
    character,
    serviceWorkers,
  })
  created.push(email)
  if (premium) await grantPremium(email)
  const api = await newClient(playwright, { cookie })
  const { profiles } = (await (await api.get('/api/me')).json()) as { profiles: { id: string }[] }
  const profile = profiles[0]!.id
  const entries = Object.entries(souls).map(([key, n]) => ({
    kind: 'soul',
    key,
    at: Date.now(),
    value: n > 1 ? { n } : true,
  }))
  const saved = await api.post('/api/progress', { data: { profile, entries } })
  if (!saved.ok()) throw new Error(`No se guardaron las almas: ${saved.status()}`)
  if (listed) {
    const list = await api.put('/api/intercambios/lista', {
      data: { profileId: profile, listed: true },
    })
    if (!list.ok()) throw new Error(`No se ofrecieron las almas: ${list.status()}`)
  }
  return { context, page, api, profile }
}

/** Cuántas tiene de cada alma, según el servidor. */
export async function soulsOf({ api, profile }: Trader): Promise<Record<string, number>> {
  const response = await api.get(`/api/progress?profile=${profile}`)
  const { entries } = (await response.json()) as {
    entries: { kind: string; key: string; value?: true | { n?: number } }[]
  }
  return Object.fromEntries(
    entries
      .filter(({ kind }) => kind === 'soul')
      .map(({ key, value }) => [key, typeof value === 'object' ? (value.n ?? 1) : 1]),
  )
}

/** Borra a quienes creó la prueba: la base se comparte, y un reintento los vería ofreciendo. */
export async function removeTraders(): Promise<void> {
  const emails = created.splice(0)
  if (emails.length === 0) return
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query('delete from member where email = any($1)', [emails])
  } finally {
    await client.end()
  }
}
