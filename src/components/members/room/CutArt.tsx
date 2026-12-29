import { SceneImg } from '@/components/home/SceneImg'
import type { SceneArt } from '@/components/home/scene-art'
import { StaticImg } from '@/components/site/StaticImg'

import './room.css'

/**
 * El dibujo de una tarjeta de la cuenta: un sitio del juego cortado en diagonal con alguien en él.
 * `person`, un personaje de cuerpo entero, sale de cerca; `npc`, uno del juego, entero.
 */
export function CutArt({
  place,
  sizes,
  person,
  npc,
}: {
  place: SceneArt | string
  sizes?: string
  person?: string | null
  npc?: string
}) {
  const who = person ?? npc
  return (
    <span className="mb-art" data-npc={who && !person ? '' : undefined} aria-hidden="true">
      {typeof place === 'string' ? (
        <StaticImg className="mb-art__place" src={place} loading="lazy" />
      ) : (
        <SceneImg className="mb-art__place" art={place} sizes={sizes} />
      )}
      {who && <StaticImg className="mb-art__who" src={who} loading="lazy" />}
    </span>
  )
}
