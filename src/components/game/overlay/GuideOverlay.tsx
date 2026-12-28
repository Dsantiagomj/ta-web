'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import './overlay.css'
import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'
import { onDemand } from '@/lib/site/on-demand'

import { usePageDone } from './page-done'
import type { OverlayGuide } from './read-guide'
import { overlayStrings as s } from './strings'
import { OpenButton, useOverlayWindow } from './use-overlay-window'

/** El personaje con el que se juega ahora; vacío sin personajes. */
const playing = () => readCharacters(safeStorage)?.active ?? ''

/** Lo de dentro de la ventana: leer la guía y pintarla. */
const content = onDemand(() => import('./guide-window'))

/**
 * «Encima del juego» (PREM-5, DESIGN.md, Game overlay): el botón de la cabecera de la guía
 * completa (también junto al selector de vista de /compacto) y la ventana pequeña que abre con
 * la guía, un paso a la vez. Solo con Premium: el botón de la cuenta lo baja. Solo en el
 * ordenador (CSS): el juego corre ahí. El paso se guarda por guía y personaje, y se marca en la página.
 */
export function GuideOverlay({ slug, title }: { slug: string; title: string }) {
  const { opened, inside, blocked, open } = useOverlayWindow(title, content)
  const [guide, setGuide] = useState<OverlayGuide | null>(null)
  const [step, setStep] = useState(0)
  const done = usePageDone()

  async function start() {
    const loaded = await open()
    if (!loaded) return
    const read = loaded.readGuide(document)
    setGuide(read)
    setStep(loaded.savedStep(localStore, slug, playing(), read.steps.length))
  }

  function go(next: number) {
    if (!inside || !guide || next < 0 || next >= guide.steps.length) return
    setStep(next)
    inside.saveStep(localStore, slug, playing(), next)
  }

  // Los personajes de la cuenta (localStorage y su evento): al cambiar de uno a otro con la
  // ventana abierta, va al paso del nuevo.
  useEffect(() => {
    if (!inside || !guide) return
    let who = playing()
    return onCharacterChange(() => {
      const now = playing()
      if (now === who) return
      who = now
      setStep(inside.savedStep(localStore, slug, now, guide.steps.length))
    })
  }, [inside, guide, slug])

  // El paso de la ventana, marcado en la página («En la ventana»).
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.qstep').forEach((row, index) => {
      if (opened && index === step) {
        row.dataset.overlayHere = s.here
        row.setAttribute('aria-current', 'step')
      } else {
        delete row.dataset.overlayHere
        row.removeAttribute('aria-current')
      }
    })
  }, [opened, step])

  return (
    <>
      <OpenButton
        open={Boolean(opened)}
        blocked={blocked}
        label={s.openLabel}
        onNear={content.prepare}
        onOpen={() => void start()}
      />
      {opened &&
        inside &&
        guide &&
        createPortal(
          <inside.OverlayWindow
            win={opened.win}
            kind={opened.kind}
            title={title}
            guide={guide}
            step={step}
            onGo={go}
            done={done}
          />,
          opened.win.document.body,
        )}
    </>
  )
}
