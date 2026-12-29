import type { SiteSocials } from '@/lib/site-copy/defaults'

import type { ChecklistNavItem, DofusNavItem, GameImage, NavLink, Section } from './nav'

// Qué secciones salen en la barra y en el menú del móvil, y lo que necesitan sus escenas.

/** Herramientas reúne los sitios de la web que no son guías, y entre ellos los Juegos. */
const showsTools = (sections: Section[]) =>
  sections.some(({ key, soon }) => key === 'comunidad' && !soon)

/**
 * Las secciones de la barra y del menú del móvil: las «Próximamente» no salen (solo hacen ruido
 * mientras no tienen página) y una que Torre deje de marcar vuelve aquí sola. Juegos es una carta
 * de Herramientas; si Torre la oculta, vuelve a la barra como un enlace a su página.
 */
export const menuSections = (sections: Section[]) =>
  sections.filter((sec) => !sec.soon && !(sec.key === 'juegos' && showsTools(sections)))

const WITH_PANEL = ['misiones', 'dofus', 'checklists', 'comunidad', 'almanax'] as const

export type PanelKey = (typeof WITH_PANEL)[number]

export type PanelSection = Section & { key: PanelKey }

/** Las secciones que abren una escena. Las demás son un enlace a su página. */
export const hasPanel = (sec: Section): sec is PanelSection =>
  (WITH_PANEL as readonly string[]).includes(sec.key)

/** Lo que enseñan las escenas de la barra y las franjas del menú del móvil. */
export interface MenuData {
  /** Todas las de «Navegación»: Herramientas pregunta si Juegos está abierto. */
  sections: Section[]
  dofus: DofusNavItem[]
  checklists: ChecklistNavItem[]
  /** Los sitios de Herramientas que están encendidos en este entorno (communityPlaces). */
  places?: NavLink[]
  /** El Planificador y lo demás que necesita las cuentas abiertas a todos (plannerOpen). */
  planner?: boolean
  socials?: SiteSocials
  /** Los huevos de la carta del Planificador, de «Navegación». */
  featured?: GameImage[]
}
