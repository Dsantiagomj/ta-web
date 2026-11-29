// La checklist de progresión como borrador para load.ts: la ficha, los prerrequisitos y los pasos
// con lo que enlaza cada uno (progression-links.ts). load.ts lo resuelve contra la base igual que
// las checklists portadas: misiones, logros, jefes y PNJ por su ID de DofusDB y los Dofus por el
// nombre de su objeto.
import type { ChecklistCatalogEntry } from './catalog'
import type { ProgressionDoc } from './progression'
import type { LinkReport } from './progression-links'
import type { NewChecklistDraft } from './to-checklist'

export const PROGRESSION_SLUG = 'checklist-progresion'
/** Después de las cinco del hub antiguo (catalog.ts). Luego el orden es de Torre. */
export const PROGRESSION_ORDER = 6

/** Su ficha, como las del catálogo: sin enlace a Squarespace, que no la tuvo nunca. */
export function progressionEntry(doc: ProgressionDoc): ChecklistCatalogEntry {
  return {
    id: 'progresion',
    slug: PROGRESSION_SLUG,
    name: doc.name,
    description: doc.description,
    order: PROGRESSION_ORDER,
    legacyHref: '',
    ported: true,
  }
}

export function toProgressionDraft(doc: ProgressionDoc, report: LinkReport): NewChecklistDraft {
  const entry = progressionEntry(doc)
  return {
    slug: entry.slug,
    name: entry.name,
    description: entry.description,
    order: entry.order,
    legacyHref: entry.legacyHref,
    prerequisites: { ...doc.prerequisites, needs: [] },
    steps: doc.steps.map((step) => {
      const links = report.links.get(step.n)
      return {
        // El número del paso en el Markdown: al repetir la importación, cada paso conserva su
        // stepId (load.ts) aunque Torre haya añadido o movido otros.
        legacyNumber: step.n,
        segments: [{ kind: 'plain', text: step.text }],
        note: null,
        achievements: (links?.achievements ?? []).map((achievement) => ({
          achievement,
          mode: 'all',
          on: [],
        })),
        quests: (links?.quests ?? []).map(({ quest, kind }) => ({
          quest,
          kind,
          note: null,
          optionalDoneBy: null,
        })),
        needs: [],
        closes: step.closes,
        updates: [],
        figure: links?.npc ? { npc: links.npc, art: null, role: '' } : null,
        bosses: links?.bosses ?? [],
        icon: null,
        banner: null,
        zone: step.zone,
        dofus: step.dofus,
        ...(step.section && { section: step.section }),
      }
    }),
    completedBy: [],
  }
}
