import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CACHE_ENTRY_WARN_AT } from '@/lib/site/cache-size'

// Cada lectura en caché de la página de un documento avisa cerca del límite de Next (2 MB), no solo
// la de las checklists: por encima, Next no la guarda y la recalcula en cada petición sin decirlo.

const { big, captureMessage } = vi.hoisted(() => ({ big: { text: '' }, captureMessage: vi.fn() }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage }))
vi.mock('payload', () => ({ getPayload: async () => ({}) }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))
vi.mock('@/lib/guides/dungeon-bosses', () => ({ readDungeonBosses: async () => new Map() }))
vi.mock('@/lib/zones/read', () => ({ readZoneBackground: async () => null }))
vi.mock('@/lib/guides/queries', () => ({
  findGuideBySlug: async (_payload: unknown, slug: string) => ({ slug, title: big.text }),
  findNextQuest: async () => null,
  findPublishedGuideLinks: async () => [],
  findQuestGiver: async () => null,
}))
vi.mock('@/lib/achievements/queries', () => ({
  findGuideAchievement: async () => null,
  readNoteItems: async () => new Map(),
  readSharedQuests: async () => new Map(),
  readAchievementPage: async (_payload: unknown, slug: string) => ({
    page: { slug, name: big.text },
    givers: new Map(),
    noteItems: new Map(),
    dungeonBosses: new Map(),
  }),
}))
vi.mock('@/lib/dofus-guides/queries', () => ({
  readDofusGuide: async (_payload: unknown, slug: string) => ({
    guide: { slug, name: big.text },
    achievements: new Map(),
    questGuides: new Map(),
    guideByQuest: new Map(),
    givers: new Map(),
    dungeonBosses: new Map(),
  }),
}))
vi.mock('@/lib/pages/queries', () => ({
  readSitePage: async (_payload: unknown, slug: string) => ({ slug, title: big.text }),
}))
vi.mock('@/lib/checklists/queries', () => ({
  readChecklist: async (_payload: unknown, slug: string) => ({ checklist: { slug, x: big.text } }),
  readChecklistDetails: async () => ({ q: { 1: [big.text] } }),
}))

import { publishedSource, type SlugSource } from '@/app/(frontend)/[slug]/slug-source'

const READS: [keyof SlugSource, RegExp][] = [
  ['guide', /^La guía prueba-x pesa 1\.\d\d MB/],
  ['achievement', /^El logro prueba-x pesa 1\.\d\d MB/],
  ['dofus', /^La guía de Dofus prueba-x pesa 1\.\d\d MB/],
  ['sitePage', /^La página prueba-x pesa 1\.\d\d MB/],
  ['checklist', /^La checklist prueba-x pesa 1\.\d\d MB/],
  ['checklistDetails', /^El detalle de la checklist prueba-x pesa 1\.\d\d MB/],
]

beforeEach(() => {
  captureMessage.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('lo que pesa la lectura en caché de cada documento', () => {
  it.each(READS)('%s: avisa cerca del límite con cuál es', async (name, message) => {
    big.text = 'x'.repeat(CACHE_ENTRY_WARN_AT)
    expect(JSON.stringify(await publishedSource[name]('prueba-x'))).toContain(big.text)
    expect(captureMessage).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(message),
      expect.objectContaining({ level: 'warning' }),
    )
  })

  it('cada lectura tiene su propio aviso en Sentry', async () => {
    big.text = 'x'.repeat(CACHE_ENTRY_WARN_AT)
    // Otro slug: cada entrada se avisa una vez por proceso, y «prueba-x» ya se avisó.
    for (const [name] of READS) await publishedSource[name]('prueba-y')
    const fingerprints = captureMessage.mock.calls.map(([, info]) => info.fingerprint.join())
    expect(new Set(fingerprints).size).toBe(READS.length)
  })

  it.each(READS)('%s: por debajo, no dice nada', async (name) => {
    big.text = 'x'
    await publishedSource[name]('prueba-x')
    expect(captureMessage).not.toHaveBeenCalled()
  })
})
