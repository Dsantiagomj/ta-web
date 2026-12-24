import { ENTRAR, withNext } from '@/components/members/entrar/links'
import { GAMES_PATH } from '@/lib/games/path'
import type { Ladder } from '@/lib/games/protocol'

import { gameStrings as s } from './strings'

/** Lo que le falta a quien mira para salir en la clasificación: cuenta o personaje. */
export function JoinLadder({ me }: { me: Ladder['me'] }) {
  if (me?.character) return null
  const path = me ? '/cuenta/bienvenida' : ENTRAR.signIn
  const { before, link, after } = me ? s.join.character : s.join.account
  return (
    <p className="jg-note">
      {before}
      <a href={withNext(path, GAMES_PATH)}>{link}</a>
      {after}
    </p>
  )
}
