// Las checklists de Torre, en el orden de su hub antiguo. Las que tienen `ported` llegaron enteras;
// las demás, En preparación, sin pasos, con su enlace a Squarespace. Las descripciones no llevan
// cifras: cambian con la guía. Con los demás archivos de esta carpeta salen de aquí los borradores
// con los que las pruebas comparan el progreso de la web y el de silvestre-checklist.

const SITE = 'https://www.torrentearcano.com'

export interface ChecklistCatalogEntry {
  /** El nombre del Dofus en silvestre-checklist (src/dofus/<id>/). */
  id: string
  slug: string
  name: string
  description: string
  order: number
  /** El slug de la guía de su Dofus en dofus-guides; sin él, la checklist no es de un solo Dofus. */
  dofusGuide?: string
  legacyHref: string
  /** Si se trae entera desde silvestre-checklist. */
  ported: boolean
  /**
   * Una checklist de almas (el Ocre): sus filas salen de las almas que pide `soulsQuest` (su ID
   * de DofusDB) y de sus monstruos, no de pasos.
   */
  kind?: 'souls'
  soulsQuest?: number
  /**
   * El ambiente con que se crea (el del hub antiguo); después es de Torre y la importación no
   * lo vuelve a tocar. Sin él, el de siempre: motas del color de su Dofus.
   */
  ambience?: 'snow' | 'forest'
}

const entry = (fields: Omit<ChecklistCatalogEntry, 'legacyHref'>): ChecklistCatalogEntry => ({
  ...fields,
  legacyHref: `${SITE}/${fields.slug}`,
})

export const CHECKLIST_CATALOG: ChecklistCatalogEntry[] = [
  entry({
    id: 'silvestre',
    slug: 'checklist-silvestre',
    name: 'Dofus Silvestre',
    description: 'Todo el Mundo de los Doce con la guía de Sandglass, hasta Silvosse.',
    order: 1,
    dofusGuide: 'dofus-silvestre',
    ported: true,
    ambience: 'forest',
  }),
  entry({
    id: 'hielos',
    slug: 'checklist-dofus-de-los-hielos',
    name: 'Dofus de los Hielos',
    description: 'Los misterios de la isla de Frigost, hasta el temible Conde Kontatrás.',
    order: 2,
    dofusGuide: 'dofus-de-los-hielos',
    ported: true,
    ambience: 'snow',
  }),
  entry({
    id: 'nebuloso',
    slug: 'checklist-nebuloso',
    name: 'Dofus Nebuloso',
    description: 'Anutropía, Sramvil y Xelorium, con el Dofus de los Vigilantes por el camino.',
    order: 3,
    dofusGuide: 'misiones-nebuloso',
    ported: true,
  }),
  entry({
    // La guía de Sandglass no lleva a un Dofus, los da todos: sin guía de Dofus. El huevo y
    // el color salen de los Dofus de cada paso (su camino) y del oro de su carta en el hub.
    id: 'todos',
    slug: 'checklist-todos-dofus',
    name: 'Rush de todos los Dofus',
    description: 'Del Dofawa al Vulbis en una sola ruta por todo el Mundo de los Doce.',
    order: 4,
    ported: true,
  }),
  entry({
    id: 'ocre',
    slug: 'lista-ocre',
    name: 'Dofus Ocre',
    description: 'Las almas de la eterna cosecha, una a una, hasta el Dofus Ocre.',
    order: 5,
    dofusGuide: 'dofus-ocre',
    ported: true,
    // «La eterna cosecha»: las 337 almas, de los objetivos que guarda la misión.
    kind: 'souls',
    soulsQuest: 439,
  }),
]

/** Si se traen sus pasos de silvestre-checklist (src/dofus/<id>/steps.js): las de almas no tienen. */
export const hasLegacySteps = (entry: ChecklistCatalogEntry): boolean =>
  entry.ported && entry.kind !== 'souls'
