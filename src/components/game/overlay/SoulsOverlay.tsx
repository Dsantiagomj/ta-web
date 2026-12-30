'use client'

import { createPortal } from 'react-dom'

import { onDemand } from '@/lib/site/on-demand'

import './overlay.css'
import { overlayButtonStrings as s } from './button-strings'
import { OpenButton } from './open-button'
import { useOverlayWindow } from './use-overlay-window'

/** Lo de dentro de la ventana: la lista de almas, que baja al acercarse al botón. */
const content = onDemand(() => import('./SoulsWindow'))

/**
 * «Encima del juego» en el Ocre (ocre-encima-region; DESIGN.md, Game overlay): el botón de la franja
 * del progreso y la ventana pequeña con las almas de una etapa o región. Solo con Premium (lo baja
 * el botón de la cuenta) y solo en el ordenador (CSS): el juego corre ahí.
 */
export function SoulsOverlay({ title }: { title: string }) {
  const { opened, inside, blocked, open } = useOverlayWindow(title, content)
  return (
    <>
      <OpenButton
        open={Boolean(opened)}
        blocked={blocked}
        label={s.openSouls}
        onNear={content.prepare}
        onOpen={() => void open()}
      />
      {opened &&
        inside &&
        createPortal(
          <inside.SoulsWindow win={opened.win} kind={opened.kind} title={title} />,
          opened.win.document.body,
        )}
    </>
  )
}
