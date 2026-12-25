import type { ComponentProps } from 'react'

import { BOARD_PATH } from './board-url'
import { Gate } from './Gate'
import { PostForm } from './PostForm'
import { boardStrings as s } from './strings'
import { TargetPicker } from './TargetPicker'
import type { BoardTarget, PlaceView } from './types'

/** Un destino elegido a mano, como si fuera un sitio donde solo se puede buscar para él. */
const placeOf = (target: BoardTarget): PlaceView => ({
  kind: 'guide',
  name: target.name,
  href: BOARD_PATH,
  targets: [target],
})

type Form = Pick<ComponentProps<typeof PostForm>, 'mine' | 'member' | 'onOpen' | 'onPublished'>

/**
 * Publicar desde la página del tablero: el candado de una cuenta gratis, para qué se busca y el
 * formulario. En un archivo aparte (BoardPage.tsx): casi nadie llega para publicar, y la página va pegada
 * a su tope de JavaScript.
 */
export function Publish({
  premium,
  place,
  waiting,
  target,
  onTarget,
  onOther,
  onList,
  ...form
}: Form & {
  premium: boolean
  /** El sitio del que se viene. */
  place?: PlaceView | null
  /** Falta saber para qué se puede buscar en ese sitio. */
  waiting: boolean
  /** Lo elegido a mano, si no se viene de ningún sitio. */
  target: BoardTarget | null
  onTarget: (target: BoardTarget) => void
  /** Vuelve a elegir para qué. */
  onOther: () => void
  onList?: () => void
}) {
  if (!premium) return <Gate place={place} onList={onList} />
  const formAt = (at: PlaceView, other?: () => void) => (
    <PostForm
      key={at.targets.length === 1 ? at.targets[0]!.ref : at.href}
      place={at}
      onOther={other}
      {...form}
    />
  )
  if (place) return formAt(place)
  if (waiting) {
    return (
      <p className="tb-quiet tb-wait" role="status">
        {s.loading}
      </p>
    )
  }
  if (!target) return <TargetPicker onPick={onTarget} />
  return formAt(placeOf(target), onOther)
}
