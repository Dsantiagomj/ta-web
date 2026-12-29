import { showToast } from '@/components/ui/toast'
import { PICK_CHARACTER_EVENT } from '@/lib/checklists/progress/character'

import { roomStrings as s } from './room-strings'

/** Pide jugar con otro personaje al botón de la cuenta, que es quien sincroniza y avisa. */
export function playAs(id: string) {
  const asked = new CustomEvent(PICK_CHARACTER_EVENT, { detail: { id }, cancelable: true })
  if (window.dispatchEvent(asked)) showToast(s.unpicked)
}
