import { beforeAll, describe, expect, it, vi } from 'vitest'

// Cada lectura de la caché de datos, con su clave y sus etiquetas escritas aquí tal cual. Son un
// contrato: con otra etiqueta, los hooks del panel dejan de caducarla y la página se queda vieja;
// con otra clave, se pierde lo guardado. Esta tabla solo cambia cuando se cambia una a propósito.

type Entry = { key: string[]; tags?: string[]; revalidate?: number | false }
const seen = vi.hoisted(() => [] as { key: string[]; tags?: string[]; revalidate?: number }[])
const code = vi.hoisted(() => new Map<string, string>())
vi.mock('next/cache', () => ({
  // Sin leer nada: solo apunta con qué se guarda.
  unstable_cache: (read: unknown, key: string[], options: Omit<Entry, 'key'>) => {
    seen.push({ key, ...options } as never)
    code.set(key.join(), String(read))
    return async () => []
  },
  revalidateTag: vi.fn(),
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('payload')>()),
  getPayload: async () => ({}),
}))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('404')
  },
  permanentRedirect: vi.fn(),
  redirect: vi.fn(),
  unstable_rethrow: vi.fn(),
  usePathname: vi.fn(),
  useRouter: vi.fn(),
}))

const DAY = 86400
const PAGE = 'pagina-x'
const EVERY_PAGE = ['guide-pages', 'achievement-pages', 'dofus-guides', 'checklists', 'pages']

/** Las de la página de un documento: la suya y la de los datos de todas las de su tipo. */
const documents: Record<string, Entry> = {
  guide: { key: ['guide-page', PAGE], tags: [`quest-guides:${PAGE}`, 'data:quest-guides'] },
  achievement: {
    key: ['achievement-page', PAGE],
    tags: [`achievement-pages:${PAGE}`, 'data:achievement-pages'],
  },
  dofus: { key: ['dofus-guide', PAGE], tags: [`dofus-guides:${PAGE}`, 'data:dofus-guides'] },
  sitePage: { key: ['site-page', PAGE], tags: [`pages:${PAGE}`, 'data:pages'] },
  checklist: { key: ['checklist', PAGE], tags: [`checklists:${PAGE}`, 'data:checklists'] },
  checklistDetails: {
    key: ['checklist-details', PAGE],
    tags: [`checklists:${PAGE}`, 'data:checklists'],
  },
}

/** Las listas y los índices, que salen en muchas páginas. */
const lists: Entry[] = [
  { key: ['site-counts'], tags: ['guide-pages'] },
  { key: ['dofus-nav'], tags: ['dofus-guides'] },
  { key: ['checklists'], tags: ['checklists'] },
  { key: ['home-lineup'], tags: ['checklists', 'checklist-poster', 'data:checklists'] },
  { key: ['checklist-teaser'], tags: ['checklists'] },
  { key: ['checklist-routes-2'], tags: ['checklists', 'checklist-poster', 'data:checklists'] },
  { key: ['page-nav'], tags: ['pages'] },
  { key: ['site-settings'], tags: ['site-copy'] },
  { key: ['index-texts'], tags: ['site-copy'] },
  { key: ['navigation'], tags: ['site-copy', 'dofus-guides'] },
  { key: ['live-slugs'], tags: [...EVERY_PAGE, 'redirects'] },
  { key: ['slug-lookup'], tags: [...EVERY_PAGE, 'redirects'] },
  { key: ['slug-redirects'], tags: ['redirects'] },
  { key: ['site-search-index', 'own-pages'], tags: [...EVERY_PAGE, 'site-copy'] },
  { key: ['sitemap'], tags: [...EVERY_PAGE, 'sitemap'] },
  { key: ['ads'], tags: ['ads'] },
  { key: ['metalogros-index-2'], tags: ['achievement-pages'] },
  { key: ['dofus-guides-index-2'], tags: ['dofus-guides'] },
  { key: ['planner-cards'], tags: ['dofus-guides'] },
  { key: ['planner-data'], tags: ['dofus-guides', 'guide-pages', 'achievement-pages'] },
  { key: ['dofus-import-data'], tags: ['guide-pages', 'achievement-pages'] },
  { key: ['board-places'], tags: ['checklists', 'checklist-poster', 'data:checklists'] },
  { key: ['trade-souls'], tags: ['checklists', 'checklist-poster', 'data:checklists'] },
  { key: ['trade-soul-views'], tags: ['checklists', 'checklist-poster', 'data:checklists'] },
  {
    key: ['checklist-poster-models-3'],
    tags: ['checklists', 'checklist-poster', 'data:checklists'],
  },
]

/** Las que duran menos de un día. */
const timed: Entry[] = [
  { key: ['twitch-live'], revalidate: 60 },
  { key: ['checklist-regenerate-soon'], revalidate: 60 },
  // Media hora antes de que cambie el día en París.
  { key: ['almanax', '2026-12-28'], tags: ['almanax'], revalidate: 1800 },
  { key: ['almanax-month', '2027-01'], tags: ['almanax'], revalidate: 3600 },
  { key: ['almanax-year', '2026-12-28'], tags: ['almanax'], revalidate: 1800 },
]

const byKey = (a: { key: string[] }, b: { key: string[] }) =>
  a.key.join().localeCompare(b.key.join())

describe('las claves y las etiquetas de la caché de datos', () => {
  beforeAll(async () => {
    const [{ publishedSource }, { redirectOrNotFound }, { cachedSearchIndex }, poster] =
      await Promise.all([
        import('@/app/(frontend)/[slug]/slug-source'),
        import('@/app/(frontend)/[slug]/redirect-data'),
        import('@/lib/search/cached-index'),
        import('@/endpoints/checklist-poster-progress'),
        import('@/app/(frontend)/[slug]/checklist-data'),
        import('@/app/(frontend)/site-data'),
        import('@/app/(frontend)/metalogros/[[...ruta]]/page'),
        import('@/app/(frontend)/guias-dofus/[[...ruta]]/page'),
        import('@/app/(frontend)/planificador/page'),
        import('@/app/sitemap.xml/route'),
        import('@/lib/ads/load'),
        import('@/lib/board/places-cache'),
        import('@/lib/trades/souls-cache'),
        import('@/lib/planner/queries'),
        import('@/lib/dofus-import/queries'),
      ])
    const almanax = await import('@/lib/almanax/queries')
    await almanax.loadAlmanax(Date.parse('2026-12-28T22:30:00Z'))
    await almanax.loadAlmanaxMonth('2027-01')
    await almanax.loadAlmanaxYear(Date.parse('2026-12-28T22:30:00Z'))
    for (const read of Object.values(publishedSource)) await read(PAGE)
    await redirectOrNotFound(PAGE).catch(() => {})
    await cachedSearchIndex({} as never)
    await poster.checklistPosterProgressEndpoint.handler({ payload: {} } as never)
  }, 60_000)

  it.each(Object.entries(documents))('la página de un documento: %s', (_name, entry) => {
    expect(seen).toContainEqual({ ...entry, revalidate: DAY })
  })

  it('las listas y los índices duran un día y caducan con lo que enseñan', () => {
    const keys = new Set(lists.map((entry) => entry.key.join()))
    expect(seen.filter((entry) => keys.has(entry.key.join())).sort(byKey)).toEqual(
      lists.map((entry) => ({ ...entry, revalidate: DAY })).sort(byKey),
    )
  })

  it('no hay más lecturas que estas, y ninguna comparte clave', () => {
    const all = [...Object.values(documents), ...lists, ...timed].map((entry) => entry.key.join())
    expect(seen.map((entry) => entry.key.join()).sort()).toEqual(all.sort())
  })

  // Next añade a la clave el código compilado de la función, que no es el mismo en una página que en
  // una ruta de /api: cada checklist se leía y se guardaba dos veces.
  it('la clave no depende de cómo se compile la lectura', () => {
    for (const { key } of [...Object.values(documents), ...lists]) {
      expect(code.get(key.join()), key.join()).toBe('ta-web')
    }
  })

  it.each(timed)('$key caduca con el tiempo', (entry) => {
    expect(seen).toContainEqual(entry)
  })
})
