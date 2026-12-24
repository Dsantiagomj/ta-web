import { act } from 'react'

import { CHARACTER_KEY } from '@/lib/browser-storage/keys'
import type { Character } from '@/lib/checklists/progress/character'
import { writeCharacters } from '@/lib/checklists/progress/character'
import { emptyProgress, writeProgress, type Progress } from '@/lib/checklists/progress/store'

import type { OwnList, TradeSummary } from '@/components/trades/types'

import { answers, json, serve } from './board-harness'
import { CATALOG, LIN, tradeDetail, tradePerson } from './trades-fixtures'

// Lo que contesta el servidor a los intercambios y lo que tiene el navegador, para las pruebas de su
// página y de su panel.

export const SUMMARY: TradeSummary = {
  server: 'Tal Kasha',
  waiting: { count: 0, faces: [] },
  offers: { 1: 1 },
  fits: 1,
  faces: [null],
  kept: {},
}
export const LIST: OwnList = { profileId: 'lin', server: 'Tal Kasha', listed: true, souls: [] }

export function serveTrades() {
  serve()
  answers.set('GET /api/intercambios', json({ trades: [], more: false }))
  answers.set('GET /api/intercambios/resumen', json(SUMMARY))
  answers.set('GET /api/intercambios/novedades', json({ unread: 0, turns: 0 }))
  answers.set('GET /api/intercambios/gente?', json({ people: [tradePerson()], next: null }))
  answers.set(
    'GET /api/intercambios/gente/kiwi',
    json({ ...tradePerson(), offers: [{ monsterId: 1, quantity: 1 }] }),
  )
  answers.set(
    'GET /api/intercambios/lista',
    json({ ...LIST, souls: [{ monsterId: 3, count: 2, held: 0, promised: 0, offered: 1 }] }),
  )
  answers.set('GET /api/intercambios/t1', json({ trade: tradeDetail() }))
}

/** Lo apuntado en este navegador: sus personajes y las almas que se tienen. */
export function remember({
  characters = [LIN],
  active = characters[0]?.id,
  progress = emptyProgress(),
}: {
  characters?: Character[]
  active?: string
  progress?: Progress
} = {}) {
  localStorage.clear()
  sessionStorage.clear()
  writeCharacters(localStorage, active ? { v: 1, active, list: characters } : null)
  writeProgress(localStorage, progress)
}
/** Lo hace el botón de la cuenta al elegir otro personaje. */
export const switchTo = (active: string, characters: Character[]) =>
  act(async () => writeCharacters(localStorage, { v: 1, active, list: characters }))
export const characterKey = CHARACTER_KEY

/** Las tarjetas de la lista del Ocre, con el hueco del botón. */
export const ocreList = `
  <div data-trades></div>
  <div class="sl-win">${CATALOG.map(
    ({ id, name, place, level, stage }) => `
    <div class="sl-soul" data-soul="${id}" data-stage="${stage}" data-level="${level}" data-search="${name.toLowerCase()}">
      <input type="checkbox" data-sl-own>
      <span class="sl-soul__n">${name}</span><span class="sl-soul__m">${place}\u00a0· Nv.\u00a0${level}</span>
    </div>`,
  ).join('')}</div>`
