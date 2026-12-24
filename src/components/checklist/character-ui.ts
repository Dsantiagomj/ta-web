// «Progreso de [personaje]» en la cabecera de una checklist o de las almas (PREM-1; DESIGN.md,
// Character switcher), junto a «Tus Dofus» en el planificador (UX-16) y en los metalogros. Lo cargan
// progress-ui.ts, souls-ui.ts, planner-island.ts y metalogros-progress.ts, que ya van con import().
// Lee los personajes de `ta-web:character`, que solo existe con sesión, y solo se pinta con dos o
// más. Sin cuenta, o con un personaje, la cabecera queda como la sirvió el servidor (ISR) y lo que
// se pinta (character-chip.ts) no se descarga: la checklist va justa de peso (DESIGN.md,
// Performance budgets). Su sitio (`.ck-who`) sí se pone en el momento, con su alto
// (character-ui.css): nada salta cuando llega, y el botón del grupo ya tiene dónde ir.
//
// No cambia de personaje: lo pide con PICK_CHARACTER_EVENT al menú de la cuenta, que es quien
// sincroniza; cuando termina, `ta-web:character` cambia y llega aquí como `storage`.
import {
  activeCharacter,
  readCharacters,
  type Character,
  type Characters,
  PICK_CHARACTER_EVENT,
} from '@/lib/checklists/progress/character'

import type { CharacterChip } from './character-chip'
import { safeStorage } from './progress-shared'

export interface CharacterUi {
  /** El personaje activo si sin Premium no guarda progreso; si se puede marcar, `undefined`. */
  locked(): Character | undefined
  /** El personaje en el que sí se puede marcar, para «Cambiar a …». */
  writable(): Character | undefined
  /** Pide cambiar a ese personaje. `false` si nadie lo atendió (la sesión caducó). */
  pick(id: string): boolean
  /** Vuelve a leer los personajes y repinta. `true` si cambió el activo. */
  refresh(): boolean
  destroy(): void
}

export function startCharacterUi({
  onUnhandled,
  host = document.querySelector<HTMLElement>('.ck-head > div'),
}: {
  onUnhandled: () => void
  /** Dónde va «Progreso de»: la cabecera de la checklist, o la del planificador (UX-16). */
  host?: HTMLElement | null
}): CharacterUi {
  let characters: Characters | null = readCharacters(safeStorage)
  let slot: HTMLElement | null = null
  let chip: CharacterChip | null = null
  let loading = false
  /** Falló con conexión: no va a llegar, y no se le guarda sitio. */
  let missing = false
  let stopped = false

  function paint() {
    if (!host || stopped) return
    const active = characters && characters.list.length > 1 && activeCharacter(characters)
    // Las casillas se apagan (checklist.css) pero siguen atendiendo: tocarlas dice por qué.
    document.documentElement.toggleAttribute('data-ck-ro', !!active && active.readOnly)
    if (!characters || !active || missing) {
      chip?.destroy()
      chip = null
      slot?.remove()
      slot = null
      return
    }
    if (!slot) {
      slot = document.createElement('div')
      slot.className = 'ck-who'
      host.append(slot)
    }
    if (chip) {
      chip.paint(characters, active)
    } else if (!loading) {
      loading = true
      import('./character-chip')
        .then(({ createCharacterChip }) => {
          loading = false
          // Ya no hace falta: se salió de la página, o quedó un solo personaje.
          if (stopped || !slot) return
          chip = createCharacterChip(slot, pick)
          // Con los personajes de ahora: pudieron cambiar mientras llegaba.
          paint()
        })
        .catch((error: unknown) => {
          loading = false
          if (stopped) return
          console.error(error)
          // Sin conexión, llegará cuando vuelva. Con ella no (un despliegue nuevo ya no tiene ese
          // trozo): fuera su sitio. `onLine` puede mentir, así que `online` prueba otra vez igual.
          missing = navigator.onLine
          if (missing) paint()
          window.addEventListener('online', retry, { once: true })
        })
    }
  }

  function retry() {
    missing = false
    paint()
  }

  function pick(id: string): boolean {
    const event = new CustomEvent(PICK_CHARACTER_EVENT, { detail: { id }, cancelable: true })
    const handled = !window.dispatchEvent(event)
    if (!handled) onUnhandled()
    return handled
  }

  paint()

  return {
    locked: () => {
      const active = activeCharacter(characters)
      return active?.readOnly ? active : undefined
    },
    writable: () => characters?.list.find((c) => !c.readOnly),
    pick,
    refresh() {
      const before = characters?.active
      characters = readCharacters(safeStorage)
      paint()
      return characters?.active !== before
    },
    destroy() {
      stopped = true
      window.removeEventListener('online', retry)
      chip?.destroy()
      slot?.remove()
      document.documentElement.removeAttribute('data-ck-ro')
    },
  }
}
