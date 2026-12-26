import type { ChecklistSettings, SettingName } from './settings'

// Los textos del panel de ajustes, aparte: viajan con él, que solo baja al abrirlo.

interface SettingRow<K extends SettingName = SettingName> {
  name: K
  label: string
  hint?: string
  options: [ChecklistSettings[K], string][]
}
const row = <K extends SettingName>(value: SettingRow<K>) => value as unknown as SettingRow

export const settingsPanelStrings = {
  title: 'Ajustes de la checklist',
  close: 'Cerrar los ajustes',
  saved: 'Valen para todas las checklists y se guardan en este navegador.',
  reset: 'Restablecer',
  groups: [
    {
      title: 'Al usarla',
      rows: [
        row({
          name: 'open',
          label: 'Al abrirla, ir a',
          options: [
            ['next', 'Mi siguiente'],
            ['first', 'El paso 1'],
          ],
        }),
        row({
          name: 'after',
          label: 'Al completar un paso',
          options: [
            ['next', 'Ir al siguiente'],
            ['stay', 'Quedarme'],
          ],
        }),
      ],
    },
    {
      title: 'Lista de pasos',
      rows: [
        row({
          name: 'done',
          label: 'Pasos hechos',
          options: [
            ['show', 'Mostrar'],
            ['hide', 'Ocultar'],
          ],
        }),
        row({
          name: 'list',
          label: 'Cada paso',
          hint: 'Compacto: solo el número y el nombre.',
          options: [
            ['full', 'Completo'],
            ['compact', 'Compacto'],
          ],
        }),
      ],
    },
    {
      title: 'Dentro del paso',
      rows: [
        row({
          name: 'owned',
          label: 'Objetos que ya tienes',
          options: [
            ['show', 'Mostrar'],
            ['hide', 'Ocultar'],
          ],
        }),
        row({
          name: 'quests',
          label: 'Misiones hechas',
          options: [
            ['full', 'Completas'],
            ['fold', 'Plegadas'],
          ],
        }),
        row({
          name: 'optional',
          label: 'Misiones opcionales',
          options: [
            ['show', 'Mostrar'],
            ['hide', 'Ocultar'],
          ],
        }),
        row({
          name: 'souls',
          label: 'Almas para el Dofus Ocre',
          hint: 'Sin ellas, sus jefes salen en «Jefes».',
          options: [
            ['show', 'Mostrar'],
            ['hide', 'Ocultar'],
          ],
        }),
      ],
    },
    {
      title: 'Lectura',
      rows: [
        row({
          name: 'size',
          label: 'Tamaño de letra',
          options: [
            ['1', 'Pequeña'],
            ['2', 'Mediana'],
            ['3', 'Grande'],
          ],
        }),
      ],
    },
  ],
}
