// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it } from 'vitest'

import { applyPremium } from '@/components/theme-picker/picker-ui'
import { SHARED_UNTIL_KEY, STATE_KEY } from '@/lib/browser-storage/keys'
import { joinAll } from '@/lib/checklists/progress/join'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { SHARED_FOR_ALL_UNTIL, sharedUntil } from '@/lib/checklists/progress/shared-until'
import {
  PROGRESS_KEY,
  emptyGone,
  emptyProgress,
  onProgressWrite,
  readProgress,
  type Progress,
} from '@/lib/checklists/progress/store'
import { hasApart, joinApart } from '@/lib/progress-sync/join'
import { readQueue } from '@/lib/progress-sync/queue'
import { captureUnsent } from '@/lib/progress-sync/sync'
import type { Me } from '@/lib/site/me'

// Hasta cuándo comparte sus checklists quien mira, y lo que se junta al tener Premium.
const me = (over: object) => applyPremium({ signedIn: true, premium: false, ...over } as Me)
const LATER = SHARED_FOR_ALL_UNTIL + 90 * 24 * 60 * 60 * 1000

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-premium')
})

describe('sharedUntil', () => {
  it('sin cuenta o con la gratis, hasta la fecha de corte', () => {
    expect(sharedUntil()).toBe(SHARED_FOR_ALL_UNTIL)
    me({})
    expect(sharedUntil()).toBe(SHARED_FOR_ALL_UNTIL)
  })

  it('con Premium, siempre; al acabarse, hasta que se acabó; y al volver, siempre otra vez', () => {
    me({ premium: true })
    expect(sharedUntil()).toBe(Infinity)
    me({ sharedUntil: LATER })
    expect(sharedUntil()).toBe(LATER)
    me({ premium: true })
    expect(sharedUntil()).toBe(Infinity)
  })

  it('un Premium que se acabó antes de la fecha de corte no quita lo compartido hasta ella', () => {
    me({ sharedUntil: 5 })
    expect(sharedUntil()).toBe(SHARED_FOR_ALL_UNTIL)
  })

  it('con la sesión caducada sigue compartido lo de entonces; al volver manda la cuenta', () => {
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p1' }))
    me({ premium: true })
    const now = Date.now()
    applyPremium({ signedIn: false })
    const until = Number(localStorage.getItem(SHARED_UNTIL_KEY))
    expect(until).toBeGreaterThanOrEqual(now)
    // La página siguiente ya no sabe que hubo Premium, y la fecha no se mueve.
    applyPremium({ signedIn: false })
    expect(Number(localStorage.getItem(SHARED_UNTIL_KEY))).toBe(until)
    me({})
    expect(localStorage.getItem(SHARED_UNTIL_KEY)).toBeNull()
  })

  it('tras cerrar sesión no queda ninguna fecha', () => {
    me({ premium: true })
    applyPremium({ signedIn: false })
    expect(localStorage.getItem(SHARED_UNTIL_KEY)).toBeNull()
  })

  it('la hora de corte no es de un día anterior al release que lleva el cambio', () => {
    const release = /^## v1\.40\.0 \((\d{4}-\d{2}-\d{2})\)/m.exec(
      readFileSync('CHANGELOG.md', 'utf8'),
    )
    if (release) expect(SHARED_FOR_ALL_UNTIL).toBeGreaterThan(Date.parse(release[1]!))
  })
})

describe('joinApart', () => {
  const apartOnly = () => {
    const p = emptyProgress()
    p.quests['7:10'] = { o: 'done', by: { c: 7, s: 'a' }, at: 100 }
    return JSON.stringify(p)
  }

  it('junta lo que hay, y lo que llega después la siguiente vez', () => {
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p1', capturedAt: 200 }))
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    joinApart(localStorage)
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['10'])
    // Y sale hacia la cuenta, aunque sus horas sean de antes de lo ya enviado.
    const queued = readQueue(localStorage).map(({ kind, key }) => `${kind} ${key}`)
    expect(queued.sort()).toEqual(['quest 10', 'quest 7:10'])
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    joinApart(localStorage)
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['10'])
  })

  // Con algo que se eligió no subir (hasta 200), lo que se marcó sin sincronizador (250) y lo que se trajo
  // de la cuenta (300), en las dos checklists y en la compartida: todas las combinaciones.
  const EXCLUDED = 200
  const marks = [undefined, 100, EXCLUDED, 250, 300].flatMap((at) =>
    at ? (['done', 1] as const).map((o) => ({ o, at })) : [undefined],
  )
  const cases = marks.flatMap((seven) =>
    marks.flatMap((eight) =>
      marks.flatMap((all) => [undefined, 150, 260].map((gone) => ({ seven, eight, all, gone }))),
    ),
  )

  it('lo que se eligió no subir se junta aquí: a la cuenta va lo mismo que sin juntar', () => {
    for (const { seven, eight, all, gone } of cases) {
      const p = emptyProgress()
      if (seven) p.quests['7:10'] = { ...seven, by: { c: 7, s: 'a' } }
      if (eight) p.quests['8:10'] = { ...eight, by: { c: 8, s: 'x' } }
      if (all) p.quests['10'] = { ...all, by: { c: 7, s: 'a' } }
      if (gone) p.gone = { ...emptyGone(), quests: { '7:10': gone } }
      const open = () => {
        localStorage.clear()
        const state = { v: 1, profile: 'p1', capturedAt: EXCLUDED, leftOut: true }
        localStorage.setItem(STATE_KEY, JSON.stringify(state))
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
      }
      /** Lo que sale ahora y al volver a abrir la web. */
      const sent = () => {
        captureUnsent(localStorage)
        return readQueue(localStorage)
      }
      open()
      const asIs = sent()
      open()
      const heard: unknown[] = []
      const stop = onProgressWrite(() => heard.push(1))
      joinApart(localStorage)
      stop()
      const why = JSON.stringify(p)
      expect(heard, why).toEqual([])
      expect(sent(), why).toEqual(asIs)
      expect(hasApart(localStorage), why).toBe(false)
      const reached = (from: Progress) => Object.entries(from.quests).map(([id, { o }]) => [id, o])
      expect(reached(readProgress(localStorage)), why).toEqual(reached(joinAll(p)))
    }
  })

  it('lo que la cuenta vuelve a traer después de juntarlo aquí no gana a lo que se marcó luego', () => {
    const state = { v: 1, profile: 'p1', capturedAt: 200, leftOut: true }
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
    const account = emptyProgress()
    account.quests['7:10'] = { o: 'done', by: { c: 7, s: 'a' }, at: 300 }
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(account))
    joinApart(localStorage)
    const later = readProgress(localStorage)
    later.quests['10'] = { o: 1, by: { c: 7, s: 'a' }, at: 500 }
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(mergeProgress(later, account)))
    joinApart(localStorage)
    expect(readProgress(localStorage).quests).toEqual({ 10: expect.objectContaining({ o: 1 }) })
    expect(hasApart(localStorage)).toBe(false)
  })

  it('después de juntar no queda nada, aunque siga el rastro', () => {
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p1' }))
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    expect(hasApart(localStorage)).toBe(true)
    joinApart(localStorage)
    expect(readProgress(localStorage).gone?.quests).toHaveProperty('7:10')
    expect(hasApart(localStorage)).toBe(false)
  })

  it('espera a que se elija qué importar', () => {
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    joinApart(localStorage)
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['7:10'])
  })
})
