// Lo que aplica los ajustes de dentro del paso (step-settings.ts) baja solo a quien cambió alguno:
// las checklists van justas de su presupuesto de JavaScript.
import { onDemand } from '@/lib/site/on-demand'

import { checklistSettings, DEFAULT_SETTINGS } from './settings'

export const stepSettingsPart = onDemand(() => import('./step-settings'))

/** Si algún ajuste de dentro del paso no es el de fábrica: sin ninguno, el paso va como llegó. */
export function stepSettingsWanted(): boolean {
  const now = checklistSettings()
  return (['owned', 'quests', 'optional', 'souls'] as const).some(
    (name) => now[name] !== DEFAULT_SETTINGS[name],
  )
}
