'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import './overlay.css'
import { OverlayWindow } from './OverlayWindow'
import { localStore } from '@/lib/browser-storage/storage'
import { readGuide, savedStep, saveStep, type OverlayGuide } from './read-guide'
import { overlayStrings as s } from './strings'
import { OpenButton, useOverlayWindow } from './use-overlay-window'

/**
 * «Encima del juego» (PREM-5, DESIGN.md, Game overlay): el botón de la cabecera de la guía
 * completa (también junto al selector de vista de /compacto) y la ventana pequeña que abre con
 * la guía, un paso a la vez. Solo con Premium: el botón de la cuenta lo baja. Solo en el
 * ordenador (CSS): el juego corre ahí. El paso se guarda por guía y se marca en la página.
 */
export function GuideOverlay({ slug, title }: { slug: string; title: string }) {
  const { opened, blocked, open } = useOverlayWindow(title)
  const [guide, setGuide] = useState<OverlayGuide | null>(null)
  const [step, setStep] = useState(0)

  async function start() {
    const read = readGuide(document)
    if (!(await open())) return
    setGuide(read)
    setStep(savedStep(localStore, slug, read.steps.length))
  }

  function go(next: number) {
    if (!guide || next < 0 || next >= guide.steps.length) return
    setStep(next)
    saveStep(localStore, slug, next)
  }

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
        onOpen={() => void start()}
      />
      {opened &&
        guide &&
        createPortal(
          <OverlayWindow
            win={opened.win}
            kind={opened.kind}
            title={title}
            guide={guide}
            step={step}
            onGo={go}
          />,
          opened.win.document.body,
        )}
    </>
  )
}
