import type { Landscape, Npc } from '../scene-art'

/**
 * El reparto de la portada, de la checklist más visitada a la menos (Umami, 28 días, leído el
 * 2026-12-28): cada una la presenta un personaje que sale en ella, en su sitio del juego. Sus
 * textos están en strings.ts y lo que enseña su hoja sale de la checklist publicada
 * (src/lib/checklists/lineup.ts). Una que Torre añade después está en «Ver todas las
 * checklists» hasta que tenga su personaje.
 */
export const LINEUP = [
  { slug: 'checklist-progresion', place: 'submar', who: 'ganymed' },
  { slug: 'checklist-silvestre', place: 'silvestre', who: 'silvosse', egg: 'dofus-silvestre' },
  { slug: 'checklist-todos-dofus', place: 'astrub', who: 'fallanster', egg: 'dofus-vulbis' },
  {
    slug: 'checklist-dofus-de-los-hielos',
    place: 'frigost',
    who: 'kontatras',
    egg: 'dofus-de-los-hielos',
  },
  { slug: 'lista-ocre', place: 'otomai', who: 'otomai', egg: 'dofus-ocre' },
  { slug: 'checklist-nebuloso', place: 'xelorium', who: 'xelor', egg: 'dofus-nebuloso' },
] as const satisfies readonly { slug: string; place: Landscape; who: Npc; egg?: string }[]

export const LINEUP_SLUGS = LINEUP.map(({ slug }) => slug)
