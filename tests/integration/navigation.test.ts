import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DOFUS_FEATURED, SECTIONS } from '@/components/site/nav'
import { navigationDefaults } from '@/lib/site-copy/defaults'
import { ADD_GAMES_ROW } from '@/migrations/20261224_180100_navegacion_juegos_fila'
import {
  ADD_COMMUNITY_ROW,
  RESTORE_DOFUS_TEXT,
  UPDATE_DOFUS_TEXT,
} from '@/migrations/20261225_084800_navegacion_comunidad_fila'
import { ADD_ALMANAX_ROW } from '@/migrations/20261229_042800_navegacion_almanax_fila'
import {
  RENAME_COMMUNITY,
  RESTORE_COMMUNITY,
} from '@/migrations/20261229_160000_navegacion_herramientas'
import { readNavigation } from '@/lib/site-copy/queries'
import { seedSiteCopy } from '@/lib/site-copy/seed'
import type { User } from '@/payload-types'

import { createPanelUser, startPayload, tinyPng } from './payload'

// «Navegación»: cualquiera la lee, solo el panel la cambia, la web pinta el menú de siempre
// donde Torre no tocó nada y pnpm seed:site-copy la llena sin tocar lo suyo.

let payload: Payload
let editor: User

const PREFIX = 'navegacion-'
/** Un objeto Dofus por guía: cada guía enlaza el suyo. */
const ITEMS = [948001, 948002, 948003, 948004]
let guides: { id: number; egg: string }[] = []

/** El archivo de cada huevo, sin su extensión: la web pinta su variante WebP. */
const eggNames = (featured: { src: string }[]) =>
  featured.map(({ src }) => guides.find((g) => src.includes(g.egg.replace(/\.png$/, '')))?.egg)

/** Las secciones de siempre, cambiadas con `changes` por su clave. */
const rows = (changes: Record<string, Record<string, unknown>> = {}) =>
  navigationDefaults.sections.map((row) => ({ ...row, ...changes[row.key] }))

async function reset() {
  await payload.updateGlobal({
    slug: 'navigation',
    data: { sections: rows(), featuredDofus: [] },
    overrideAccess: true,
  })
}

async function cleanUp() {
  await payload.delete({ collection: 'dofus-guides', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'items', where: { dofusId: { in: ITEMS } } })
}

beforeAll(async () => {
  payload = await startPayload()
  editor = await createPanelUser(payload, 'editor')
  await cleanUp()
  const itemEgg = await payload.create({
    collection: 'media',
    data: { alt: 'Huevo de DofusDB' },
    file: tinyPng(),
  })
  guides = []
  for (const [i, status] of (['published', 'published', 'published', 'draft'] as const).entries()) {
    const item = await payload.create({
      collection: 'items',
      data: { dofusId: ITEMS[i]!, name: `Dofus de la navegación ${i}`, image: itemEgg.id },
    })
    const own = await payload.create({
      collection: 'media',
      data: { alt: `Huevo ${i}` },
      file: tinyPng(),
    })
    const guide = await payload.create({
      collection: 'dofus-guides',
      data: {
        slug: `${PREFIX}${i}`,
        name: `Dofus ${i}`,
        order: 900 + i,
        state: 'published',
        dofus: item.id,
        // La primera usa el huevo del objeto; las demás, el que subió Torre.
        ...(i > 0 && { egg: own.id }),
        _status: status,
      } as never,
    })
    guides.push({ id: guide.id, egg: (i > 0 ? own : itemEgg).filename! })
  }
})

afterAll(async () => {
  await reset()
  await cleanUp()
})

describe('acceso', () => {
  it('un visitante la lee y no la cambia; una cuenta del panel, sí', async () => {
    await expect(
      payload.findGlobal({ slug: 'navigation', overrideAccess: false }),
    ).resolves.toBeTruthy()
    await expect(
      payload.updateGlobal({ slug: 'navigation', data: {}, overrideAccess: false }),
    ).rejects.toThrow()
    const saved = await payload.updateGlobal({
      slug: 'navigation',
      data: { sections: rows({ misiones: { label: 'Guías' } }) },
      user: editor,
      overrideAccess: false,
    })
    expect(saved.sections?.[0]?.label).toBe('Guías')
  })

  it('no guarda una sección de menos, ni uno o dos Dofus destacados', async () => {
    await expect(
      payload.updateGlobal({
        slug: 'navigation',
        data: { sections: rows().slice(1) },
        user: editor,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
    await expect(
      payload.updateGlobal({
        slug: 'navigation',
        data: { sections: rows(), featuredDofus: [guides[0]!.id] },
        user: editor,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })
})

describe('lo que lee la web', () => {
  beforeAll(reset)

  it('sin cambios, el menú de siempre', async () => {
    expect(await readNavigation(payload)).toEqual({
      sections: SECTIONS,
      featured: DOFUS_FEATURED,
    })
  })

  it('el orden, los nombres y las casillas de Torre', async () => {
    const sections = rows({ clases: { visible: false }, mazmorras: { soon: false } })
    await payload.updateGlobal({
      slug: 'navigation',
      data: {
        sections: [sections[1]!, { ...sections[0]!, title: 'Las guías' }, ...sections.slice(2)],
      },
      user: editor,
      overrideAccess: false,
    })
    const nav = await readNavigation(payload)
    expect(nav.sections.map((s) => s.key)).toEqual([
      'dofus',
      'misiones',
      'checklists',
      'comunidad',
      'juegos',
      'almanax',
      'mazmorras',
    ])
    expect(nav.sections[1]!.title).toBe('Las guías')
    expect(nav.sections.at(-1)!.soon).toBeUndefined()
  })

  it('los Dofus destacados son los huevos de sus guías publicadas, en el orden elegido', async () => {
    await payload.updateGlobal({
      slug: 'navigation',
      data: { featuredDofus: [guides[2]!.id, guides[0]!.id, guides[1]!.id] },
      user: editor,
      overrideAccess: false,
    })
    const { featured } = await readNavigation(payload)
    expect(eggNames(featured)).toEqual([guides[2]!.egg, guides[0]!.egg, guides[1]!.egg])
  })

  it('una guía sin publicar no sale', async () => {
    await payload.updateGlobal({
      slug: 'navigation',
      data: { featuredDofus: [guides[3]!.id, guides[0]!.id, guides[1]!.id] },
      user: editor,
      overrideAccess: false,
    })
    const { featured } = await readNavigation(payload)
    expect(eggNames(featured)).toEqual([guides[0]!.egg, guides[1]!.egg])
  })
})

describe('pnpm seed:site-copy', () => {
  it('llena lo vacío y deja lo de Torre; repetirla no cambia nada', async () => {
    await payload.updateGlobal({
      slug: 'navigation',
      data: {
        sections: rows({ misiones: { label: 'Guías', title: '' }, clases: { visible: false } }),
        featuredDofus: [guides[0]!.id, guides[1]!.id, guides[2]!.id],
      },
      overrideAccess: true,
    })
    const plans = await seedSiteCopy(payload, { apply: true })
    expect(plans.find((plan) => plan.global === 'navigation')!.fills).toEqual([
      { path: 'sections.misiones.title', value: 'Misiones y logros' },
    ])
    const stored = await payload.findGlobal({ slug: 'navigation', depth: 0 })
    expect(stored.sections?.[0]).toMatchObject({ label: 'Guías', title: 'Misiones y logros' })
    expect(stored.sections?.find((row) => row.key === 'clases')?.visible).toBe(false)
    expect(stored.featuredDofus).toEqual([guides[0]!.id, guides[1]!.id, guides[2]!.id])

    const again = await seedSiteCopy(payload, { apply: true })
    expect(again.find((plan) => plan.global === 'navigation')!.fills).toEqual([])
  })
})

/** Guarda las secciones en ese orden y vuelve a poner con su migración la fila de `key`. */
async function readded(
  key: string,
  migration: typeof ADD_GAMES_ROW,
  order: string[],
  changes: Parameters<typeof rows>[0] = {},
) {
  const bySection = new Map(rows(changes).map((row) => [row.key as string, row]))
  await payload.updateGlobal({
    slug: 'navigation',
    data: { sections: order.map((name) => bySection.get(name)!) },
    overrideAccess: true,
  })
  const { drizzle } = payload.db
  await drizzle.execute(sql`DELETE FROM "navigation_sections" WHERE "key"::text = ${key}`)
  await drizzle.execute(migration)
  await drizzle.execute(migration)
  const { sections } = await payload.findGlobal({ slug: 'navigation', overrideAccess: true })
  return sections!
}

/** Lo que decía la fila antes de llamarse «Herramientas». */
const COMMUNITY_BEFORE = {
  label: 'Comunidad',
  title: 'Comunidad',
  description: 'Encuentra con quién jugar y habla con los demás.',
}

const OPEN = { clases: { soon: false }, mazmorras: { soon: false } }

describe.each([
  {
    key: 'almanax',
    migration: ADD_ALMANAX_ROW,
    place: 'delante de las que aún no tienen página',
    order: [
      'dofus',
      'misiones',
      'checklists',
      'comunidad',
      'juegos',
      'almanax',
      'clases',
      'mazmorras',
    ],
    last: [
      'misiones',
      'dofus',
      'checklists',
      'comunidad',
      'juegos',
      'clases',
      'mazmorras',
      'almanax',
    ],
  },
  {
    key: 'juegos',
    migration: ADD_GAMES_ROW,
    place: 'delante de las que aún no tienen página',
    order: [
      'dofus',
      'misiones',
      'checklists',
      'comunidad',
      'almanax',
      'juegos',
      'clases',
      'mazmorras',
    ],
    last: [
      'misiones',
      'dofus',
      'checklists',
      'comunidad',
      'almanax',
      'clases',
      'mazmorras',
      'juegos',
    ],
  },
  {
    key: 'comunidad',
    migration: ADD_COMMUNITY_ROW,
    place: 'delante de Juegos',
    order: [
      'dofus',
      'comunidad',
      'juegos',
      'almanax',
      'misiones',
      'checklists',
      'clases',
      'mazmorras',
    ],
    last: undefined,
  },
])('la fila de $key en lo que Torre ya guardó', ({ key, migration, place, order, last }) => {
  afterAll(reset)

  it(`entra una vez, ${place}, y el panel deja guardar`, async () => {
    const sections = await readded(key, migration, order, {
      misiones: { label: 'Guías' },
      checklists: { visible: false },
    })
    expect(sections.map((row) => row.key)).toEqual(order)
    // Lo que Torre cambió en las demás se queda.
    expect(sections.find((row) => row.key === 'misiones')!.label).toBe('Guías')
    expect(sections.find((row) => row.key === 'checklists')!.visible).toBe(false)
    const { id: _, ...added } = sections.find((row) => row.key === key)!
    expect(added).toEqual({
      ...navigationDefaults.sections.find((row) => row.key === key),
      ...(key === 'comunidad' && COMMUNITY_BEFORE),
    })
    await expect(
      payload.updateGlobal({
        slug: 'navigation',
        data: { sections },
        user: editor,
        overrideAccess: false,
      }),
    ).resolves.toBeTruthy()
  })

  it.each(last ? [last] : [])('sin ninguna próxima, va al final', async (...last) => {
    const sections = await readded(key, migration, last, OPEN)
    expect(sections.map((row) => row.key)).toEqual(last)
  })
})

describe('la frase de Dofus en lo que Torre ya guardó', () => {
  const OLD = 'Las guías de Dofus y las checklists para conseguirlos.'
  const after = async (description: string, migration: typeof UPDATE_DOFUS_TEXT) => {
    await payload.updateGlobal({
      slug: 'navigation',
      data: { sections: rows({ dofus: { description }, misiones: { description } }) },
      overrideAccess: true,
    })
    await payload.db.drizzle.execute(migration)
    const { sections } = await payload.findGlobal({ slug: 'navigation', overrideAccess: true })
    const text = (key: string) => sections!.find((row) => row.key === key)!.description
    // Solo se toca la fila de Dofus.
    expect(text('misiones')).toBe(description)
    return text('dofus')
  }
  afterAll(reset)

  it('la de siempre pasa a la nueva, y vuelve al deshacer', async () => {
    const now = navigationDefaults.sections.find((row) => row.key === 'dofus')!.description
    expect(await after(OLD, UPDATE_DOFUS_TEXT)).toBe(now)
    expect(await after(now, RESTORE_DOFUS_TEXT)).toBe(OLD)
  })

  it.each(['Todo sobre los Dofus.', `${OLD} `])('la de Torre se queda: «%s»', async (text) => {
    expect(await after(text, UPDATE_DOFUS_TEXT)).toBe(text)
    expect(await after(text, RESTORE_DOFUS_TEXT)).toBe(text)
  })
})

describe('«Comunidad» pasa a «Herramientas» en lo que Torre ya guardó', () => {
  afterAll(reset)

  const TOOLS = navigationDefaults.sections.find((row) => row.key === 'comunidad')!
  const community = async () => {
    const { sections } = await payload.findGlobal({ slug: 'navigation', overrideAccess: true })
    const { label, title, description } = sections!.find((row) => row.key === 'comunidad')!
    return { label, title, description }
  }
  const save = (texts: Record<string, string>) =>
    payload.updateGlobal({
      slug: 'navigation',
      data: { sections: rows({ comunidad: texts }) },
      overrideAccess: true,
    })
  const run = (query: typeof RENAME_COMMUNITY) => payload.db.drizzle.execute(query)

  it('sus textos de siempre cambian, y vuelven al deshacerla', async () => {
    await save(COMMUNITY_BEFORE)
    await run(RENAME_COMMUNITY)
    expect(await community()).toEqual({
      label: TOOLS.label,
      title: TOOLS.title,
      description: TOOLS.description,
    })
    await run(RESTORE_COMMUNITY)
    expect(await community()).toEqual(COMMUNITY_BEFORE)
  })

  it('lo que escribió Torre se queda', async () => {
    const own = { ...COMMUNITY_BEFORE, title: 'La comunidad de Torre' }
    await save(own)
    await run(RENAME_COMMUNITY)
    expect(await community()).toEqual({
      label: TOOLS.label,
      title: own.title,
      description: TOOLS.description,
    })
  })
})
