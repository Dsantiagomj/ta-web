import { describe, expect, it } from 'vitest'

import type { News, NewsDraft } from '@/lib/news/news'

import { cutNews, newsWarnings } from '../../scripts/news-plan.ts'

// Las novedades de los lectores salen con el release que las lleva: «next» es lo que aún no se
// ha publicado y `pnpm changelog <versión>` lo pasa a su día.

const item = (title: string) => ({
  icon: 'game/mision.webp',
  place: 'guides' as const,
  title,
  text: 'Un texto.',
  href: '/checklists',
  link: 'Ver',
})
const draft = (extra: Partial<NewsDraft> = {}): NewsDraft => ({
  approved: true,
  items: [item('Nueva')],
  small: [{ text: 'Un cambio.' }],
  ...extra,
})
const news = (extra: Partial<News> = {}): News => ({
  next: null,
  quiet: [],
  days: [
    { date: '2026-12-23', versions: ['v1.26.0'], items: [item('De ayer')], small: [] },
    { date: '2026-12-22', versions: ['v1.25.0'], items: [], small: [{ text: 'Algo.' }] },
  ],
  ...extra,
})

describe('cutNews', () => {
  it('lo aprobado pasa a su día, el primero, con su versión, y «next» queda vacío', () => {
    const before = news({ next: draft() })
    const after = cutNews(before, 'v1.27.0', '2026-12-24')
    expect(after.next).toBeNull()
    expect(after.days[0]).toEqual({
      date: '2026-12-24',
      versions: ['v1.27.0'],
      items: [item('Nueva')],
      small: [{ text: 'Un cambio.' }],
    })
    expect(after.days.slice(1)).toEqual(before.days)
    // Repetirlo no cambia nada.
    expect(cutNews(after, 'v1.27.0', '2026-12-24')).toEqual(after)
  })

  it('una propuesta sin aprobar no se mueve', () => {
    const before = news({ next: draft({ approved: false }) })
    expect(cutNews(before, 'v1.27.0', '2026-12-24')).toEqual(before)
  })

  it('dos versiones del mismo día van juntas, con lo más nuevo primero', () => {
    const after = cutNews(news({ next: draft() }), 'v1.26.1', '2026-12-23')
    expect(after.days).toHaveLength(2)
    expect(after.days[0].versions).toEqual(['v1.26.1', 'v1.26.0'])
    expect(after.days[0].items.map((i) => i.title)).toEqual(['Nueva', 'De ayer'])
  })

  it('si la versión se preparó otro día, su entrada cambia de fecha y suma lo nuevo', () => {
    const first = cutNews(news({ next: draft() }), 'v1.27.0', '2026-12-24')
    expect(cutNews(first, 'v1.27.0', '2026-12-26').days[0]).toEqual({
      ...first.days[0],
      date: '2026-12-26',
    })
    const more = cutNews(
      { ...first, next: draft({ items: [item('Otra')], small: [] }) },
      'v1.27.0',
      '2026-12-26',
    )
    expect(more.days[0].date).toBe('2026-12-26')
    expect(more.days[0].versions).toEqual(['v1.27.0'])
    expect(more.days[0].items.map((i) => i.title)).toEqual(['Otra', 'Nueva'])
    expect(more.days).toHaveLength(3)
  })

  it('«nada que contar» queda apuntado con su versión y su motivo, sin día en la página', () => {
    const before = news({ next: { nothing: 'Solo cambios internos.' } })
    const after = cutNews(before, 'v1.26.1', '2026-12-24')
    expect(after).toEqual({
      ...before,
      next: null,
      quiet: [{ version: 'v1.26.1', reason: 'Solo cambios internos.' }],
    })
    // Si después sí hubo algo que contar, deja de estar callada.
    const told = cutNews({ ...after, next: draft() }, 'v1.26.1', '2026-12-24')
    expect(told.quiet).toEqual([])
    expect(told.days[0].versions).toEqual(['v1.26.1'])
    // Y al revés: una versión que ya cuenta algo no pasa a callada.
    const still = cutNews({ ...told, next: { nothing: 'Un arreglo.' } }, 'v1.26.1', '2026-12-24')
    expect(still).toEqual(told)
  })
})

describe('newsWarnings', () => {
  it('con la versión contada o callada no dice nada', () => {
    const told = cutNews(news({ next: draft() }), 'v1.27.0', '2026-12-24')
    expect(newsWarnings(told, 'v1.27.0')).toEqual([])
    const quiet = cutNews(news({ next: { nothing: 'Interno.' } }), 'v1.27.0', '2026-12-24')
    expect(newsWarnings(quiet, 'v1.27.0')).toEqual([])
  })

  it('avisa si falta la entrada y dice cómo callarla', () => {
    for (const version of ['v1.27.0', undefined]) {
      const [warning, ...rest] = newsWarnings(news(), version)
      expect(rest).toEqual([])
      expect(warning).toContain(version ?? 'la próxima versión')
      expect(warning).toContain('"nothing"')
    }
  })

  it('avisa si la propuesta no está aprobada, también con la versión ya preparada', () => {
    const proposal = news({ next: draft({ approved: false }) })
    expect(newsWarnings(proposal, 'v1.27.0')).toEqual([
      expect.stringMatching(/sin aprobar.*v1\.27\.0/),
    ])
    const told = cutNews(news({ next: draft() }), 'v1.27.0', '2026-12-24')
    expect(newsWarnings({ ...told, next: draft({ approved: false }) }, 'v1.27.0')).toHaveLength(1)
  })

  it('avisa si lo aprobado o lo callado no se pasó a la versión', () => {
    for (const next of [draft(), { nothing: 'Interno.' }]) {
      expect(newsWarnings(news({ next }), 'v1.27.0')).toEqual([
        expect.stringContaining('pnpm changelog 1.27.0'),
      ])
    }
  })
})
