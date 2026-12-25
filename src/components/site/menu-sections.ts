import type { CSSProperties } from 'react'

import type { SiteSocials } from '@/lib/site-copy/defaults'

import type { ChecklistNavItem, DofusNavItem, GameImage, NavLink, Section } from './nav'

// Qué secciones salen en el menú de arriba y en el del móvil, y lo que necesitan sus paneles.

/** Clases y mazmorras del menú (classLinks, dungeonLinks); sin ellas, las de siempre. */
export interface SiteCounts {
  classes?: number
  dungeons?: number
}

/** El color de la sección, de donde lo lee site.css. */
export const accent = (sec: Section) => ({ '--color-section': sec.accent }) as CSSProperties

/**
 * Las secciones del menú de arriba y del móvil: las «Próximamente» no salen (solo hacen ruido
 * mientras no tienen página) y una que Torre deje de marcar vuelve aquí sola.
 */
export const menuSections = (sections: Section[]) => sections.filter((sec) => !sec.soon)

const WITH_PANEL = ['misiones', 'dofus', 'checklists', 'comunidad'] as const

export type PanelKey = (typeof WITH_PANEL)[number]

export type PanelSection = Section & { key: PanelKey }

/** Las secciones que abren un panel. Las demás son un enlace a su página. */
export const hasPanel = (sec: Section): sec is PanelSection =>
  (WITH_PANEL as readonly string[]).includes(sec.key)

/** Lo que enseñan los paneles del menú de arriba y las tarjetas del menú del móvil. */
export interface MenuData {
  counts?: SiteCounts
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  /** Los sitios de Comunidad que están encendidos en este entorno (communityPlaces). */
  places?: NavLink[]
  /** El Planificador necesita las cuentas abiertas a todos (plannerOpen). */
  planner?: boolean
  socials?: SiteSocials
  /** Los huevos de la tarjeta del Planificador, de «Navegación». */
  featured?: GameImage[]
}
