import { createPortal } from 'react-dom'

import { OpenButton } from '@/components/game/overlay/open-button'
import { useOverlayWindow } from '@/components/game/overlay/use-overlay-window'
import { onDemand } from '@/lib/site/on-demand'

import { plannerStrings as s } from './planner-strings'
import type { ShoppingList } from './use-shopping-list'

/** Lo de dentro de la ventana, que baja al acercarse a su botón. */
const content = onDemand(() => import('./AlmanaxWindow'))

/** «Encima del juego» de la lista de ofrendas: lo único del Almanax que es de Premium. */
export default function ListOverlay({ list }: { list: ShoppingList }) {
  const { opened, inside, blocked, open } = useOverlayWindow(s.window, content)
  return (
    <>
      <OpenButton
        open={Boolean(opened)}
        blocked={blocked}
        label={s.openLabel}
        onNear={content.prepare}
        onOpen={() => void open()}
      />
      {opened &&
        inside &&
        createPortal(
          <inside.AlmanaxWindow win={opened.win} kind={opened.kind} list={list} />,
          opened.win.document.body,
        )}
    </>
  )
}
