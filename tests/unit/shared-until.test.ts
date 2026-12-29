// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it } from 'vitest'

import { applyPremium } from '@/components/theme-picker/picker-ui'
import { SHARED_UNTIL_KEY, STATE_KEY } from '@/lib/browser-storage/keys'
import { SHARED_FOR_ALL_UNTIL, sharedUntil } from '@/lib/checklists/progress/shared-until'
import { PROGRESS_KEY, emptyProgress, readProgress } from '@/lib/checklists/progress/store'
import { startJoin } from '@/lib/progress-sync/join'
import { readQueue } from '@/lib/progress-sync/queue'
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

  it('la fecha de corte es posterior al día del release que lleva el cambio', () => {
    const release = /^## v2\.0\.0 \((\d{4}-\d{2}-\d{2})\)/m.exec(
      readFileSync('CHANGELOG.md', 'utf8'),
    )
    const day = 24 * 60 * 60 * 1000
    if (release) {
      expect(SHARED_FOR_ALL_UNTIL).toBeGreaterThanOrEqual(Date.parse(release[1]!) + day)
    }
  })
})

describe('startJoin', () => {
  const apartOnly = () => {
    const p = emptyProgress()
    p.quests['7:10'] = { o: 'done', by: { c: 7, s: 'a' }, at: 100 }
    return JSON.stringify(p)
  }

  it('junta lo que hay y lo que llega después', () => {
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p1', capturedAt: 200 }))
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    const stop = startJoin(localStorage)
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['10'])
    // Y sale hacia la cuenta, aunque sus horas sean de antes de lo ya enviado.
    const queued = readQueue(localStorage).map(({ kind, key }) => `${kind} ${key}`)
    expect(queued.sort()).toEqual(['quest 10', 'quest 7:10'])
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['10'])
    stop()
  })

  it('espera a que se elija qué importar', () => {
    localStorage.setItem(PROGRESS_KEY, apartOnly())
    startJoin(localStorage)()
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['7:10'])
  })
})
