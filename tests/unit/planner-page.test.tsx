// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import PlannerPage, { generateMetadata } from '@/app/(frontend)/planificador/page'

// /planificador (PREM-10, AU-34): los datos de la ruta solo se leen con Premium; sin él, las
// tarjetas inertes, el candado y una ruta de ejemplo escrita a mano.

const currentAccount = vi.hoisted(() => vi.fn())
vi.mock('@/lib/members/require-member', () => ({ currentAccount }))
const readPlannerData = vi.hoisted(() => vi.fn())
vi.mock('@/lib/planner/queries', () => ({ readPlannerData }))
vi.mock('@/app/(frontend)/site-data', () => ({
  loadSiteSettings: async () => ({ name: 'Torrente Arcano', description: '', ogImage: null }),
}))
vi.mock('@/lib/site/cached-read', () => ({ cachedList: () => async () => [] }))
vi.mock('@/components/planner/MemberPlanner', () => ({
  MemberPlanner: () => <div data-boot="" />,
}))

const show = async () => {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(await PlannerPage())
  return host
}
const SAMPLE = 'Así se ve una ruta'

beforeEach(() => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  currentAccount.mockReset().mockResolvedValue({ signedIn: false })
  readPlannerData.mockReset().mockResolvedValue({})
})
afterEach(() => vi.unstubAllEnvs())

it('/planificador se indexa con su dirección limpia, y en la beta no', async () => {
  const open = await generateMetadata()
  expect(open).toMatchObject({
    title: 'Planificador de Dofus',
    alternates: { canonical: '/planificador' },
  })
  expect(open.robots).toBeUndefined()

  vi.stubEnv('MEMBERS_BETA', '1')
  expect((await generateMetadata()).robots).toEqual({ index: false, follow: false })
})

describe.each([
  ['sin sesión', { signedIn: false }],
  ['con cuenta gratis', { signedIn: true, premium: false, profiles: [] }],
])('/planificador %s', (_, account) => {
  beforeEach(() => currentAccount.mockResolvedValue(account))

  it('enseña una ruta de ejemplo y no lee ni manda los datos de la ruta', async () => {
    const page = await show()
    expect(readPlannerData).not.toHaveBeenCalled()
    expect(page.querySelector('[data-boot]')).toBeNull()

    const sample = page.querySelector<HTMLElement>('section[aria-labelledby="plan-sample-h"]')!
    expect(sample.querySelector('h2')!.textContent).toBe(SAMPLE)
    for (const text of [
      'Ejemplo',
      'Con Dofus de los Hielos y Dofus Ébano elegidos.',
      'Parada 1',
      'Llanuras de Cania',
      'La tierra banquisa',
      'Nivel 100 · Capitán Ardier',
      'Parada 2',
      'Mazmorras juntas',
      'Se hacen una sola vez',
      'Morsagüino Real',
      'Una vez, cuenta para 2 misiones: Las joyas de la corona, Los cazadores',
      'Requisito',
      'Con Premium, la tuya lleva solo lo que le falta a tu personaje.',
    ])
      expect(sample.textContent).toContain(text)
    // Lo único que se puede pulsar en el ejemplo es ir a Premium.
    const controls = [...sample.querySelectorAll('a, button')]
    expect(controls.map((el) => [el.textContent, el.getAttribute('href')])).toEqual([
      ['Ver Premium', '/premium'],
    ])
  })

  it('el ejemplo va antes de «Tus Dofus», y el candado antes de las tarjetas', async () => {
    const page = await show()
    const headings = [...page.querySelectorAll('h2')].map((h) => h.textContent)
    expect(headings).toEqual([SAMPLE, 'Tus Dofus'])
    const pick = page.querySelector('.plan-pick')!
    const lock = pick.querySelector('.mb-lock')!
    const grid = pick.querySelector('[data-plan-grid]')!
    expect(grid.hasAttribute('inert')).toBe(true)
    expect(lock.compareDocumentPosition(grid)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})

describe('/planificador', () => {
  it('con Premium, la ruta de verdad y ningún ejemplo', async () => {
    currentAccount.mockResolvedValue({ signedIn: true, premium: true, profiles: [{ id: 'p1' }] })
    const page = await show()
    expect(readPlannerData).toHaveBeenCalledOnce()
    expect(page.querySelector('[data-boot]')).not.toBeNull()
    expect(page.textContent).not.toContain(SAMPLE)
    expect(page.querySelector('.mb-lock')).toBeNull()
  })

  it('las imágenes del ejemplo están, con su tamaño', async () => {
    const images = [...(await show()).querySelectorAll<HTMLImageElement>('.plan-ex img')]
    expect(images.length).toBeGreaterThan(0)
    for (const image of images) {
      const file = join('public', image.getAttribute('src')!)
      expect(existsSync(file), file).toBe(true)
      const { width, height } = await sharp(readFileSync(file)).metadata()
      const ratio = Number(image.getAttribute('width')) / Number(image.getAttribute('height'))
      expect(ratio, file).toBeCloseTo(width / height, 1)
    }
  })
})
