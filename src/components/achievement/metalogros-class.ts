// La misión de clase del personaje con el que se juega (Premium; metalogros-progress.ts): su clase ya
// elegida y con su cara. La elige una vez por personaje; después manda lo que toque la persona.

import { achievementProgressStrings as s } from '@/lib/achievements/progress-strings'
import type { Character } from '@/lib/checklists/progress/character'

export interface ClassPick {
  paint(active: Character | null): void
  stop(): void
}

/** Null si la zona no tiene misión de clase. */
export function classPick(section: HTMLElement): ClassPick | null {
  const box = section.querySelector<HTMLElement>('.wm-class')
  if (!box) return null
  const inputs = [...box.querySelectorAll<HTMLInputElement>('input')]
  const who = box.querySelector<HTMLElement>('.wm-class__who')!
  const invite = who.textContent!
  let playing: Character | null = null

  /** El de su clase: `head` es «…/cabezas/xelor-mujer.webp». */
  const inputOf = ({ head }: Character) => inputs.find(({ value }) => head?.includes(`/${value}-`))
  const faceOf = (input: HTMLInputElement) => input.parentElement!.querySelector('img')!
  const say = () => {
    const own = playing && inputOf(playing)?.checked
    who.textContent = own ? s.classOf(playing!.name) : invite
  }

  box.addEventListener('change', say)
  return {
    paint(active) {
      if (active?.id !== playing?.id || active?.head !== playing?.head) {
        const before = playing && inputOf(playing)
        if (before) faceOf(before).src = `/img/game/cabezas/${before.value}-hombre.webp`
        const input = active && inputOf(active)
        if (input) {
          input.checked = true
          faceOf(input).src = active.head!
        } else if (before) before.checked = false
      }
      playing = active
      say()
    },
    stop: () => box.removeEventListener('change', say),
  }
}
