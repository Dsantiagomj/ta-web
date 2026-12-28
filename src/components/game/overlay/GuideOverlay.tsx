'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import './overlay.css'
import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'
import { onDemand } from '@/lib/site/on-demand'

import type { OverlayGuide } from './read-guide'
import { overlayStrings as s } from './strings'
import { OpenButton, useOverlayWindow } from './use-overlay-window'

/** El personaje con el que se juega ahora; vacío sin personajes. */
const playing = () => readCharacters(safeStorage)?.active ?? ''

function nameWindow(win: Window, title: string) {
  win.document.title = s.windowTitle(title)
}

/** Una guía de la ventana: la de la página o una de las que le siguen en su logro. */
interface Shown {
  slug: string
  title: string
  guide: OverlayGuide
}

/** Lo que enseña la ventana: la última de `guides`, en `step`. La primera es la de la página. */
interface Place {
  guides: Shown[]
  step: number
}

/** Lo de dentro de la ventana: leer la guía y pintarla. */
const content = onDemand(() => import('./guide-window'))

/**
 * «Encima del juego» (PREM-5, DESIGN.md, Game overlay): el botón de la cabecera de la guía
 * completa (también junto al selector de vista de /compacto) y la ventana pequeña que abre con
 * la guía, un paso a la vez. Solo con Premium: el botón de la cuenta lo baja. Solo en el
 * ordenador (CSS): el juego corre ahí. El paso se guarda por guía y personaje, y se marca en la página.
 * Al acabar, la ventana sigue con la siguiente misión del logro sin cerrarse: trae su guía y la
 * página se queda donde está, porque cambiar de página cerraría la ventana.
 */
export function GuideOverlay({ slug, title }: { slug: string; title: string }) {
  const { opened, inside, blocked, open } = useOverlayWindow(title, content)
  const [place, setPlace] = useState<Place | null>(null)
  const shown = place?.guides.at(-1)
  const step = place?.step ?? 0
  const own = place?.guides.length === 1

  async function start() {
    const loaded = await open()
    if (!loaded) return
    const guide = loaded.readGuide(document)
    setPlace({
      guides: [{ slug, title, guide }],
      step: loaded.savedStep(localStore, slug, playing(), guide.steps.length),
    })
  }

  function go(to: number) {
    if (!inside || !place || !shown) return
    if (to < 0) {
      // Antes del primer paso está el último de la guía de la que se vino.
      const guides = place.guides.slice(0, -1)
      const last = guides.at(-1)
      if (last) setPlace({ guides, step: Math.max(0, last.guide.steps.length - 1) })
      return
    }
    if (to >= shown.guide.steps.length) return
    setPlace({ ...place, step: to })
    inside.saveStep(localStore, shown.slug, playing(), to)
  }

  /** Devuelve por qué no se pudo pasar a la siguiente, para decirlo; null si se pudo. */
  async function goNext(): Promise<string | null> {
    const next = shown?.guide.next
    if (!inside || !place || !next) return s.nextFailed
    const guide = await inside.loadQuestGuide(next.href).catch(() => null)
    if (!guide) return s.nextFailed
    if (guide.steps.length === 0) return s.nextNoSteps
    const { guides } = place
    const at = inside.savedStep(localStore, next.slug, playing(), guide.steps.length)
    // Si mientras llegaba se cambió de paso o de guía, o se abrió otra ventana, ya no toca.
    setPlace((now) =>
      now?.guides === guides && now.step === place.step
        ? { guides: [...guides, { slug: next.slug, title: next.title, guide }], step: at }
        : now,
    )
    return null
  }

  // El título de la ventana (su documento), con la guía que enseña.
  useEffect(() => {
    if (opened && shown) nameWindow(opened.win, shown.title)
  }, [opened, shown])

  // Los personajes de la cuenta (localStorage y su evento): al cambiar de uno a otro con la
  // ventana abierta, va al paso del nuevo.
  useEffect(() => {
    if (!inside || !shown) return
    const { slug: at, guide } = shown
    let who = playing()
    return onCharacterChange(() => {
      const now = playing()
      if (now === who) return
      who = now
      const step = inside.savedStep(localStore, at, now, guide.steps.length)
      setPlace((current) => current && { ...current, step })
    })
  }, [inside, shown])

  // El paso de la ventana, marcado en la página («En la ventana»).
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.qstep').forEach((row, index) => {
      if (opened && own && index === step) {
        row.dataset.overlayHere = s.here
        row.setAttribute('aria-current', 'step')
      } else {
        delete row.dataset.overlayHere
        row.removeAttribute('aria-current')
      }
    })
  }, [opened, own, step])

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
        shown &&
        createPortal(
          <inside.OverlayWindow
            win={opened.win}
            kind={opened.kind}
            key={shown.slug}
            title={shown.title}
            guide={shown.guide}
            step={step}
            own={own}
            first={own && step === 0}
            onGo={go}
            onNext={goNext}
          />,
          opened.win.document.body,
        )}
    </>
  )
}
