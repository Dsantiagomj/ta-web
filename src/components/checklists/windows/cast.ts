import { homeStrings } from '@/components/home/strings'
import { LINEUP } from '@/components/home/lineup/cast'
import type { SceneArt } from '@/components/home/scene-art'
import type { ChecklistEntry } from '@/lib/checklists/list'

/** Los personajes en grande (scripts/build-checklist-figures.ts): el ancho a 1240 px de alto. */
const FIGURES = {
  ganymed: 1208,
  silvosse: 1022,
  fallanster: 747,
  kontatras: 478,
  otomai: 675,
  xelor: 636,
} as const
type Figure = keyof typeof FIGURES

export const figureArt = (name: Figure): SceneArt => {
  const width = FIGURES[name]
  const file = (height: number) => `/img/checklists/${name}-${height}.avif`
  return {
    src: file(1240),
    width,
    height: 1240,
    srcSet: `${file(620)} ${Math.round(width / 2)}w, ${file(1240)} ${width}w`,
  }
}
export const FIGURE_ART = (Object.keys(FIGURES) as Figure[]).map(figureArt)

/** Cómo se encuadra un personaje, en partes de su figura. */
export interface Framing {
  /** Dónde tiene los ojos, desde arriba: en el móvil la ventana cerrada los deja en el centro. */
  eyes: number
  /** Dónde tiene la cara, desde la izquierda: cerrada, la ventana la centra. */
  face: number
  /** Lo que ocupa del alto de la ventana. */
  tall: number
  /** Dónde queda en la ventana abierta, desde la izquierda. */
  open?: number
}

const FRAMING: Record<(typeof LINEUP)[number]['slug'], Framing> = {
  'checklist-progresion': { eyes: 0.25, face: 0.48, tall: 0.58, open: 0.82 },
  'checklist-silvestre': { eyes: 0.16, face: 0.34, tall: 0.84 },
  'checklist-todos-dofus': { eyes: 0.16, face: 0.36, tall: 0.86 },
  'checklist-dofus-de-los-hielos': { eyes: 0.34, face: 0.55, tall: 0.88 },
  'lista-ocre': { eyes: 0.31, face: 0.47, tall: 0.82 },
  'checklist-nebuloso': { eyes: 0.32, face: 0.29, tall: 0.84 },
}

/** La frase de una en su ventana, si no es la de la portada, que tiene menos sitio. */
const TEXT: Partial<Record<(typeof LINEUP)[number]['slug'], string>> = {
  'checklist-dofus-de-los-hielos': 'Los misterios de la isla de Frigost, hasta el Conde Kontatrás.',
}

/** El PNJ que subió Torre, para una checklist que aún no tiene su personaje. */
export const PANEL_FRAMING: Framing = { eyes: 0.2, face: 0.5, tall: 0.8 }

/**
 * Las checklists en el orden del reparto de la portada, con su nombre corto y su frase; las que
 * no están en él van después, en el orden de Torre y con lo que escribió en el panel.
 */
export function castOf(entries: readonly ChecklistEntry[]) {
  const copy = homeStrings.lineup.cast
  const known = LINEUP.flatMap((one) => {
    const entry = entries.find(({ slug }) => slug === one.slug)
    if (!entry) return []
    const { name, text } = copy[one.slug]
    return [
      {
        entry,
        name,
        text: TEXT[one.slug] ?? text,
        place: one.place,
        who: one.who,
        framing: FRAMING[one.slug],
      },
    ]
  })
  const slugs = new Set<string>(LINEUP.map(({ slug }) => slug))
  const others = entries.flatMap((entry) =>
    slugs.has(entry.slug)
      ? []
      : [
          {
            entry,
            name: entry.name,
            text: entry.description,
            place: undefined,
            who: undefined,
            framing: PANEL_FRAMING,
          },
        ],
  )
  return [...known, ...others]
}
export type CastMember = ReturnType<typeof castOf>[number]
