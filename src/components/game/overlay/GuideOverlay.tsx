'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'

import './overlay.css'
import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'
import { onDemand } from '@/lib/site/on-demand'

import { guideUrl, trailOf, useGuideStack, type OpenedGuide } from './guide-stack'
import { overlaySearchStrings as f, overlayStrings as s } from './strings'
import { OpenButton, useOverlayWindow } from './use-overlay-window'

/** El personaje con el que se juega ahora; vacío sin personajes. */
const playing = () => readCharacters(safeStorage)?.active ?? ''

function nameWindow(win: Window, title: string) {
  win.document.title = s.windowTitle(title)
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
  const stack = useGuideStack(
    inside && {
      load: (at) => inside.loadQuestGuide(guideUrl(at)),
      saved: (at, total) => inside.savedStep(localStore, at, playing(), total),
      save: (at, step) => inside.saveStep(localStore, at, playing(), step),
    },
  )
  const { place, shown, step, moveTo } = stack
  // La primera es la de la página.
  const own = place?.guides.length === 1

  async function start() {
    const loaded = await open()
    if (!loaded) return
    const guide = loaded.readGuide(document)
    stack.reset({
      guides: [{ slug, title, guide }],
      step: loaded.savedStep(localStore, slug, playing(), guide.steps.length),
    })
  }

  /** Devuelve por qué no se pudo pasar a la siguiente, para decirlo; null si se pudo. */
  function goNext(): Promise<string | null> {
    const next = shown?.guide.next
    if (!next) return Promise.resolve(s.nextFailed)
    return stack.open(next, { failed: s.nextFailed, noSteps: s.nextNoSteps })
  }

  /** Una guía del buscador: otra se abre encima; una que ya pasó, donde se dejó. */
  function openGuide(guide: OpenedGuide) {
    return stack.open(guide, { failed: f.openFailed, noSteps: f.noSteps })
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
      moveTo(inside.savedStep(localStore, at, now, guide.steps.length))
    })
  }, [inside, shown, moveTo])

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
            onGo={stack.go}
            onNext={goNext}
            search={{ current: shown.slug, trail: trailOf(place), onOpen: openGuide }}
          />,
          opened.win.document.body,
        )}
    </>
  )
}
