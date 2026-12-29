// Lo que enseña la muestra de «Encima del juego» al final de una guía (DESIGN.md, Overlay promo):
// una captura de la propia guía y tres de sus pasos seguidos, cortos. Código puro.
import type { ImageAsset } from '@/components/ui/types'

import type { GuideContent, GuideStep } from './page'
import { stepText } from './step-nav'

export interface OverlayDemo {
  shot: ImageAsset
  steps: { number: number; text: string }[]
  /** Los pasos de la guía: «Paso 4 de 12». */
  total: number
}

const SHOWN = 3
/** Lo que cabe en la ventana de muestra. */
const MAX_TEXT = 130

/** El principio del paso: las frases enteras que caben y, si no cabe ninguna, hasta una palabra. */
function brief(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  if (line.length <= MAX_TEXT) return line
  const cut = line.slice(0, MAX_TEXT)
  const sentence = cut.match(/^.*[.!?](?=\s)/)?.[0]
  return sentence ?? `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`
}

const stepShot = (step: GuideStep | undefined): ImageAsset | undefined =>
  step?.blocks.flatMap((block) => (block.kind === 'image' ? [block.image] : []))[0]

/** Tres pasos seguidos con texto que empiezan en uno con captura. Sin ellos, no hay muestra. */
export function overlayDemo({ steps }: Pick<GuideContent, 'steps'>): OverlayDemo | null {
  const texts = steps.map((step) => brief(stepText(step)))
  const from = steps.findIndex(
    (step, index) =>
      stepShot(step) &&
      texts.slice(index, index + SHOWN).filter((text) => text !== '').length === SHOWN,
  )
  const shot = stepShot(steps[from])
  if (!shot) return null
  return {
    shot,
    steps: texts
      .slice(from, from + SHOWN)
      .map((text, offset) => ({ number: from + offset + 1, text })),
    total: steps.length,
  }
}
