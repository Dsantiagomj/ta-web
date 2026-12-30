'use client'

import { useEffect } from 'react'

import { localStore, safeStorage } from '@/lib/browser-storage/storage'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'

import {
  guideUrl,
  trailOf,
  useGuideStack,
  type OpenedGuide,
  type StackedGuide,
} from './guide-stack'
import type { OverlayKind } from './open-window'
import { OverlayWindow } from './OverlayWindow'
import { loadQuestGuide, savedStep, saveStep } from './read-guide'
import { overlayButtonStrings as opener } from './button-strings'
import { overlayStrings as s } from './strings'

/** El personaje con el que se juega ahora; vacío sin personajes. */
const playing = () => readCharacters(safeStorage)?.active ?? ''

function nameWindow(win: Window, title: string) {
  win.document.title = opener.windowTitle(title)
}

const io = {
  load: (slug: string) => loadQuestGuide(guideUrl(slug)),
  saved: (slug: string, total: number) => savedStep(localStore, slug, playing(), total),
  save: (slug: string, step: number) => saveStep(localStore, slug, playing(), step),
}

/**
 * La ventana de una guía con sus guías una encima de otra (guide-stack.ts): la de la página, las
 * siguientes del logro y las que se buscan. Baja con lo de dentro de la ventana, no con el botón,
 * que viaja en cada página con Premium (cuentas-peso.spec.ts). Marca en la página el paso de su
 * guía mientras la enseña.
 */
export function GuideStackWindow({
  win,
  kind,
  start,
}: {
  win: Window
  kind: OverlayKind
  /** La guía de la página, en el paso en que se abre. */
  start: { guide: StackedGuide; step: number }
}) {
  const stack = useGuideStack(io, { guides: [start.guide], step: start.step })
  const { place, shown, step, moveTo } = stack
  // La primera es la de la página.
  const own = place?.guides.length === 1

  // El título de la ventana (su documento), con la guía que enseña.
  useEffect(() => {
    if (shown) nameWindow(win, shown.title)
  }, [win, shown])

  // El paso de la ventana, marcado en la página («En la ventana»); al cerrarla, se quita.
  useEffect(() => {
    if (!own) return
    const row = document.querySelectorAll<HTMLElement>('.qstep')[step]
    if (!row) return
    row.dataset.overlayHere = s.here
    row.setAttribute('aria-current', 'step')
    return () => {
      delete row.dataset.overlayHere
      row.removeAttribute('aria-current')
    }
  }, [own, step])

  // Los personajes de la cuenta (localStorage y su evento): al cambiar de uno a otro con la
  // ventana abierta, va al paso del nuevo.
  useEffect(() => {
    if (!shown) return
    const { slug: at, guide } = shown
    let who = playing()
    return onCharacterChange(() => {
      const now = playing()
      if (now === who) return
      who = now
      moveTo(savedStep(localStore, at, now, guide.steps.length))
    })
  }, [shown, moveTo])

  if (!place || !shown) return null

  /** Devuelve por qué no se pudo pasar a la siguiente, para decirlo; null si se pudo. */
  function goNext(): Promise<string | null> {
    const next = shown?.guide.next
    if (!next) return Promise.resolve(s.nextFailed)
    return stack.open(next, { failed: s.nextFailed, noSteps: s.nextNoSteps })
  }

  /** Una guía del buscador: otra se abre encima; una que ya pasó, donde se dejó. */
  function openGuide(guide: OpenedGuide) {
    return stack.open(guide, { failed: s.openFailed, noSteps: s.noSteps })
  }

  return (
    <OverlayWindow
      win={win}
      kind={kind}
      key={shown.slug}
      title={shown.title}
      guide={shown.guide}
      step={step}
      own={own}
      first={own && step === 0}
      onGo={stack.go}
      onNext={goNext}
      search={{
        current: shown.slug,
        page: start.guide.slug,
        trail: trailOf(place),
        onOpen: openGuide,
      }}
    />
  )
}
