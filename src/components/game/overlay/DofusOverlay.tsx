'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { onDemand } from '@/lib/site/on-demand'

import { overlayButtonStrings as s } from './button-strings'
import { OpenButton, SmallOpenButton } from './open-button'
import './overlay.css'
import { readScene } from './read-dofus'
import { useOverlayWindow } from './use-overlay-window'

/** Lo de dentro de la ventana, una misión a la vez. */
const content = onDemand(() => import('./DofusWindow'))

/** El dibujo del botón cambia con la misión que toca, que marca la isla de Premium en la página. */
function useScene() {
  const [scene, setScene] = useState(() => readScene(document))
  // Sincroniza con el DOM de la página: la isla de Premium marca ahí las misiones hechas.
  useEffect(() => {
    const path = document.querySelector('.dpath')
    if (!path) return
    const watch = new MutationObserver(() => setScene(readScene(document)))
    watch.observe(path, { subtree: true, attributes: true, attributeFilter: ['data-done'] })
    return () => watch.disconnect()
  }, [])
  return scene
}

/**
 * «Encima del juego» en la guía de un Dofus (DESIGN.md, Game overlay: Dofus): el botón de la llegada,
 * el pequeño de la barra (`bar`) y la ventana con el camino, misión a misión. Solo con Premium (lo
 * baja el botón de la cuenta) y solo en el ordenador (CSS): el juego corre ahí.
 */
export default function DofusOverlay({ title, bar }: { title: string; bar: HTMLElement | null }) {
  const { opened, inside, blocked, open } = useOverlayWindow(title, content)
  const [where, setWhere] = useState<string>()
  const scene = useScene()
  const button = {
    open: Boolean(opened),
    label: s.openDofus,
    onNear: content.prepare,
    onOpen: () => void open(),
  }
  return (
    <>
      <OpenButton {...button} blocked={blocked} scene={scene} where={where} />
      {bar && createPortal(<SmallOpenButton {...button} />, bar)}
      {opened &&
        inside &&
        createPortal(
          <inside.DofusWindow
            win={opened.win}
            kind={opened.kind}
            title={title}
            onPlace={setWhere}
          />,
          opened.win.document.body,
        )}
    </>
  )
}
