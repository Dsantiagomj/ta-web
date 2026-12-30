'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'

import './overlay.css'
import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { readCharacters } from '@/lib/checklists/progress/character'
import { onDemand } from '@/lib/site/on-demand'

import { overlayButtonStrings as s } from './button-strings'
import type { StackedGuide } from './guide-stack'
import { OpenButton, type GameScene } from './open-button'
import { useOverlayWindow } from './use-overlay-window'

/** Lo de dentro de la ventana: leer la guía y pintarla, y las guías que se abren encima. */
const content = onDemand(() => import('./guide-window'))

/**
 * «Encima del juego» (PREM-5, DESIGN.md, Game overlay): el botón de la cabecera de la guía
 * completa (también junto al selector de vista de /compacto) y la ventana pequeña que abre con
 * la guía, un paso a la vez. Solo con Premium: el botón de la cuenta lo baja. Solo en el
 * ordenador (CSS): el juego corre ahí. El paso se guarda por guía y personaje, y se marca en la página.
 * Al acabar, la ventana sigue con la siguiente misión del logro sin cerrarse: trae su guía y la
 * página se queda donde está, porque cambiar de página cerraría la ventana.
 */
export function GuideOverlay({
  slug,
  title,
  scene,
}: {
  slug: string
  title: string
  /** El dibujo del botón; sin él, va en una línea. */
  scene?: GameScene
}) {
  const { opened, inside, blocked, open } = useOverlayWindow(title, content)
  // Con qué guía y paso se abrió; `n` cambia en cada apertura, para empezar de nuevo.
  const [start, setStart] = useState<{ n: number; guide: StackedGuide; step: number } | null>(null)

  async function begin() {
    const loaded = await open()
    if (!loaded) return
    const guide = loaded.readGuide(document)
    const who = readCharacters(safeStorage)?.active ?? ''
    setStart((before) => ({
      n: (before?.n ?? 0) + 1,
      guide: { slug, title, guide },
      step: loaded.savedStep(localStore, slug, who, guide.steps.length),
    }))
  }

  return (
    <>
      <OpenButton
        open={Boolean(opened)}
        blocked={blocked}
        scene={scene}
        label={s.openGuide}
        onNear={content.prepare}
        onOpen={() => void begin()}
      />
      {opened &&
        inside &&
        start &&
        createPortal(
          <inside.GuideStackWindow
            key={start.n}
            win={opened.win}
            kind={opened.kind}
            start={start}
          />,
          opened.win.document.body,
        )}
    </>
  )
}
