// Lo que llevas de cada Dofus en su índice (DESIGN.md, Dofus guides index), solo con Premium: la barra de
// cada tarjeta y, en la escena, el huevo que se llena y cuánto lleva con quien juegas. Las misiones de
// cada uno están en `data-q` de su tarjeta. Fuera de React: la escena la cambia DofusScene.tsx, y
// aquí se vuelve a poner lo suyo en cuanto cambia.

import { teamParty } from '@/components/game/team-party'
import { teamProgress } from '@/components/game/team-progress'
import { localStore } from '@/lib/browser-storage/storage'
import { parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'

import { fillEgg, greyEgg } from './egg-fill'
import { indexProgressStrings as s } from './index-progress-strings'

interface Card {
  /** Su dirección, sin la barra: la misma que la escena lleva en `data-dofus`. */
  slug: string
  marks: QuestMark[]
  bar: HTMLElement
}

/** Las filas de una tarjeta: «12 34,35», las alternativas con comas (questRowsAttr). */
const cardRows = (value: string) =>
  value.split(' ').map((row) => parseQuestMark(row.replaceAll(',', ' ')))

function addBar(cell: HTMLElement): HTMLElement {
  const bar = document.createElement('span')
  bar.className = 'dgal__done'
  bar.setAttribute('role', 'img')
  bar.innerHTML = '<span class="dgal__done-bar"></span><span class="dgal__done-p"></span>'
  cell.querySelector('.dgal__txt')!.append(bar)
  return bar
}

let started = false

/** Arranca la isla una vez por pestaña. Devuelve cómo pararla (los tests). */
export function startIndexProgress(): () => void {
  if (started) return () => {}
  const storage = localStore()
  if (!storage) return () => {}
  started = true

  const cards = [...document.querySelectorAll<HTMLElement>('.dgal__cell[data-q]')].map(
    (cell): Card => ({
      slug: cell.querySelector('a')!.getAttribute('href')!.slice(1),
      marks: cardRows(cell.dataset.q!),
      bar: addBar(cell),
    }),
  )
  const percents = new Map<string, number>()
  let who = ''

  const paintScene = () => {
    const scene = document.querySelector<HTMLElement>('.dscene')
    const text = scene?.querySelector('.dscene__pc')
    if (!scene || !text || !who) return
    const percent = percents.get(scene.dataset.dofus!)
    // Un Dofus sin misiones que marcar: su huevo se queda entero.
    if (percent !== undefined) greyEgg(scene.querySelector('.dscene__float'))
    fillEgg(scene, percent ?? 100)
    const says = percent === undefined ? '' : s.scene(who, percent)
    if (text.textContent !== says) text.textContent = says
  }

  const paint = () => {
    const now = teamParty(storage, data)
    if (!now) return
    for (const { slug, marks, bar } of cards) {
      const done = now.who.reduce(
        (sum, one) => sum + marks.filter((mark) => data.did(one, mark)).length,
        0,
      )
      const ratio = done / (marks.length * now.who.length)
      const percent = Math.round(ratio * 100)
      percents.set(slug, percent)
      bar.style.setProperty('--ratio', String(ratio))
      bar.setAttribute('aria-label', s.label(percent))
      bar.querySelector('.dgal__done-p')!.textContent = s.percent(percent)
    }
    who = now.team ? s.everyone : now.active.name
    paintScene()
  }

  const data = teamProgress(storage, {
    ids: () => cards.flatMap(({ marks }) => marks.flatMap((mark) => mark.ids)),
    paint,
  })
  data.read()
  paint()
  // Otro Dofus en la escena trae su propio huevo y su propio hueco.
  const watch = new MutationObserver(paintScene)
  const scene = document.querySelector('.dscene')
  if (scene) watch.observe(scene, { childList: true, subtree: true })

  return () => {
    watch.disconnect()
    data.stop()
    started = false
  }
}
