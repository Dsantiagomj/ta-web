'use client'

import { useCallback, useState } from 'react'

import type { OverlayGuide } from './read-guide'

/** Una guía que pasó por la ventana: su slug y su título. */
export interface OpenedGuide {
  slug: string
  title: string
}

/** Una guía de la ventana, y el paso en el que se dejó al abrir otra encima. */
export interface StackedGuide extends OpenedGuide {
  guide: OverlayGuide
  left?: number
}

/** Lo que enseña la ventana: la última de `guides`, en `step`. */
export interface GuidePlace {
  guides: StackedGuide[]
  step: number
}

/**
 * Cómo trae una guía y su paso guardado. Llega de fuera: la isla del botón no carga
 * `read-guide.ts`, que baja con lo de dentro de la ventana.
 */
export interface GuideStackIO {
  load: (slug: string) => Promise<OverlayGuide>
  saved: (slug: string, total: number) => number
  save: (slug: string, step: number) => void
}

/** La página de una guía en la web, en URL absoluta: la ventana es otro documento. */
export const guideUrl = (slug: string) => new URL(`/${slug}`, window.location.origin).href

/** Las de la ventana sin su guía: lo que el buscador lista en «En esta ventana». */
export const trailOf = (place: GuidePlace | null): OpenedGuide[] =>
  (place?.guides ?? []).map(({ slug, title }) => ({ slug, title }))

/**
 * Las guías que pasaron por la ventana, una encima de otra: la de la página (ninguna, en la
 * checklist), las siguientes del logro y las que se buscaron. Cada una recuerda el paso en que se
 * dejó, y al volver a ella se sigue ahí.
 */
export function useGuideStack(io: GuideStackIO | null) {
  const [place, setPlace] = useState<GuidePlace | null>(null)
  const shown = place?.guides.at(-1) ?? null
  const moveTo = useCallback((step: number) => setPlace((now) => now && { ...now, step }), [])

  /** Vuelve a la de debajo, al paso en que se dejó; false si no hay ninguna debajo. */
  function back(): boolean {
    if (!place || place.guides.length < 2) return false
    const guides = place.guides.slice(0, -1)
    const { left, ...below } = guides.at(-1)!
    setPlace({
      guides: [...guides.slice(0, -1), below],
      step: left ?? Math.max(0, below.guide.steps.length - 1),
    })
    return true
  }

  /** A otro paso de la que se ve; antes del primero, la de debajo. */
  function go(to: number) {
    if (!io || !place || !shown) return
    if (to < 0) return void back()
    if (to >= shown.guide.steps.length) return
    setPlace({ ...place, step: to })
    io.save(shown.slug, to)
  }

  /**
   * Trae una guía y la pone encima, en su paso guardado; si ya estaba en la ventana, vuelve a
   * ella, al paso en que se dejó. Devuelve el aviso que lo dice si no pudo, o null.
   */
  async function open(
    { slug, title }: OpenedGuide,
    problems: { failed: string; noSteps: string },
  ): Promise<string | null> {
    if (!io) return problems.failed
    const at = place?.guides.findIndex((one) => one.slug === slug) ?? -1
    if (place && at >= 0) {
      const guides = place.guides.slice(0, at + 1)
      const { left, ...target } = guides.at(-1)!
      setPlace({
        guides: [...guides.slice(0, -1), target],
        step: left ?? io.saved(slug, target.guide.steps.length),
      })
      return null
    }
    const guide = await io.load(slug).catch(() => null)
    if (!guide) return problems.failed
    if (guide.steps.length === 0) return problems.noSteps
    const before = place
    const below = (before?.guides ?? []).map((one, index, all) =>
      index === all.length - 1 ? { ...one, left: before!.step } : one,
    )
    const step = io.saved(slug, guide.steps.length)
    // Si mientras llegaba se cambió de paso o de guía, o se abrió otra ventana, ya no toca.
    setPlace((now) => (now === before ? { guides: [...below, { slug, title, guide }], step } : now))
    return null
  }

  return {
    place,
    shown,
    step: place?.step ?? 0,
    go,
    back,
    open,
    /** Empieza de nuevo: con la guía de la página al abrir la ventana, o sin ninguna. */
    reset: setPlace,
    /** El paso de la que se ve, sin guardarlo: el de otro personaje. */
    moveTo,
  }
}
