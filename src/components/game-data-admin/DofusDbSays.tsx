'use client'

import { useFormFields } from '@payloadcms/ui'

import { dofusSays } from '@/lib/game-data/quest-admin'
import { gameDataStrings } from '@/lib/game-data/strings'

/**
 * La línea de ayuda de un campo de «Tu corrección» (odd/tasks/panel-escritura.md, S8): repite la
 * ayuda de siempre y, debajo, lo que dice DofusDB («El juego dice: 98»), para ver qué se corrige.
 * Va como `Description` del campo y no guarda nada.
 */
export function DofusDbSays({ field, help }: { field: 'name' | 'level'; help?: string }) {
  const values = useFormFields(([fields]) => ({
    name: fields.name?.value,
    levelMin: fields.levelMin?.value,
    levelMax: fields.levelMax?.value,
  }))
  const says = dofusSays(field, values)
  return (
    <>
      {help ? <div className="field-description">{help}</div> : null}
      {says ? (
        <div className="ta-dofus-says">
          {gameDataStrings.says.prefix} <strong>{says}</strong>
        </div>
      ) : null}
    </>
  )
}
