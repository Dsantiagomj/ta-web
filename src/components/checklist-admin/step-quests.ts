// Las misiones de un paso que traen sus objetos de las guías, leídas del estado del formulario de
// Payload (un campo por ruta, «steps.2.quests.0.quest»). Sin React: lo usa StepGuideNeeds.tsx.
import { siblingPath } from '@/lib/admin/checklist-pickers'
import { relationId, relationIds } from '@/lib/admin/row-labels'

type FormFields = Record<string, { value?: unknown } | undefined>

/**
 * Las que el paso hace, como en la página (src/lib/checklists/guide-needs.ts): ni las que solo se
 * aceptan ni las filas que valen por varias misiones. `path` es la ruta de un campo del paso.
 */
export function doneQuestIds(fields: FormFields, path: string): number[] {
  const quests = siblingPath(path, 'quests')
  const count = Number(fields[quests]?.value ?? 0)
  const ids = Array.from({ length: Number.isInteger(count) ? count : 0 }, (_, n) => {
    const value = (name: string) => fields[`${quests}.${n}.${name}`]?.value
    if (value('kind') === 'take' || relationIds(value('alternatives')).length) return null
    return relationId(value('quest'))
  })
  return [...new Set(ids.filter((id) => id !== null))]
}
