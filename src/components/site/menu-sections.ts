import type { CSSProperties } from 'react'

import {
  type ChecklistNavItem,
  type DofusNavItem,
  featuredChecklists,
  type GameImage,
  type Section,
} from './nav'

// Qué secciones salen en el menú de arriba y en el del móvil, y lo que necesitan sus paneles.

export interface SiteCounts {
  /** Guías de misión publicadas. */
  guides: number
  /** Logros distintos de esas guías. */
  achievements: number
  /** Clases y mazmorras del menú (classLinks, dungeonLinks); sin ellas, las de siempre. */
  classes?: number
  dungeons?: number
}

/** El color de la sección, de donde lo lee site.css. */
export const accent = (sec: Section) => ({ '--color-section': sec.accent }) as CSSProperties

/**
 * Las secciones del menú de arriba y del móvil: Checklists va dentro del panel de Dofus y las
 * «Próximamente» no salen (solo hacen ruido mientras no tienen página); el pie y la portada
 * sí las enseñan, y una que Torre deje de marcar vuelve aquí sola.
 */
export const menuSections = (sections: Section[]) =>
  sections.filter((sec) => sec.key !== 'checklists' && !sec.soon)

/**
 * Las checklists del panel de Dofus y del móvil: las primeras del menú (featuredChecklists),
 * las demás tras «Ver todas las checklists». Ninguna si Torre ocultó Checklists o la puso
 * «Próximamente» en «Navegación», como hace el pie con su enlace.
 */
export const menuChecklists = (sections: Section[], checklists: ChecklistNavItem[]) =>
  sections.some((sec) => sec.key === 'checklists' && !sec.soon)
    ? featuredChecklists(checklists)
    : []

/** Las secciones que abren un panel. Las demás son un enlace a su página (Clases y Mazmorras). */
export const hasPanel = (sec: Section) => sec.key === 'misiones' || sec.key === 'dofus'

export type PanelProps = {
  sec: Section
  counts: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  featured?: GameImage[]
}
