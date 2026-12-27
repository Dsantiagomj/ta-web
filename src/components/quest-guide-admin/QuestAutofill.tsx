'use client'

import { FieldDescription, useDocumentInfo, useForm } from '@payloadcms/ui'
import type { FieldDescriptionClientProps } from 'payload'
import { useCallback, useEffect, useRef } from 'react'

import { availableSlug } from '@/lib/guides/autofill'
import {
  NEEDS_PATH,
  REWARD_ITEMS_PATH,
  REWARD_LEVELS_PATH,
  plannedFormFill,
  stillEmpty,
} from '@/lib/guides/form-fill'
import { guideStrings } from '@/lib/guides/strings'

import { DofusDbFillButton, type FillOutcome } from '../admin/DofusDbFillButton'
import { fetchLinkedQuest, slugTaken, useApiUrl, useSelectedQuestId } from './linked-quest'

/**
 * Descripción del campo de la misión. Al elegir otra misión, rellena en el formulario el
 * título, el slug, el SEO y el resumen que estén vacíos, sin esperar a guardar; el botón
 * «Rellenar con datos del juego» hace lo mismo cuando Torre lo pide. Al guardar, el hook
 * fillFromQuest rellena en el servidor solo al crear la guía o al cambiar de misión: lo que
 * Torre vacía después se queda vacío.
 */
export function QuestAutofill({ path }: FieldDescriptionClientProps) {
  const questId = useSelectedQuestId()
  const apiUrl = useApiUrl()
  const { id: docId } = useDocumentInfo()
  const { addFieldRow, dispatchFields, getDataByPath, setModified } = useForm()
  // La misión con la que se abrió la guía no rellena nada sola: solo un cambio de Torre.
  const lastQuestId = useRef(questId)

  const fillEmpty = useCallback(
    async (id: number): Promise<FillOutcome> => {
      const quest = await fetchLinkedQuest(apiUrl, id)
      if (!quest) return 'error'
      if (lastQuestId.current !== id) return 'nothing'
      const read = (fieldPath: string) => getDataByPath(fieldPath)
      const planned = plannedFormFill(read, quest)
      const { slug } = planned.values
      if (typeof slug === 'string') {
        planned.values.slug = await availableSlug(slug, (candidate) =>
          slugTaken(apiUrl, candidate, docId),
        )
      }
      if (lastQuestId.current !== id) return 'nothing'

      // Torre pudo escribir mientras se comprobaba el slug: solo se rellena lo que sigue vacío.
      const { values, needsItems, rewardItems, rewardLevels } = stillEmpty(planned, read)
      for (const [fieldPath, value] of Object.entries(values)) {
        dispatchFields({ type: 'UPDATE', path: fieldPath, value, valid: true })
      }
      // Una fila por objeto, ya con su objeto y su cantidad.
      const lists = [
        [NEEDS_PATH, needsItems],
        [REWARD_ITEMS_PATH, rewardItems],
      ] as const
      const addItemRows = (listPath: string, schemaPath: string, rows: typeof needsItems) =>
        rows.forEach(({ item, quantity }, rowIndex) => {
          addFieldRow({
            path: listPath,
            rowIndex,
            schemaPath,
            subFieldState: {
              item: { initialValue: item, value: item, valid: true },
              quantity: { initialValue: quantity, value: quantity, valid: true },
            },
          })
        })
      for (const [listPath, rows] of lists) addItemRows(listPath, listPath, rows)
      // Un tramo por fila, con sus cifras; sus objetos van después, en la lista de la fila.
      rewardLevels.forEach(({ items, ...tier }, rowIndex) => {
        addFieldRow({
          path: REWARD_LEVELS_PATH,
          rowIndex,
          schemaPath: REWARD_LEVELS_PATH,
          subFieldState: Object.fromEntries(
            Object.entries(tier).map(([name, value]) => [
              name,
              { initialValue: value, value, valid: true },
            ]),
          ),
        })
        addItemRows(`${REWARD_LEVELS_PATH}.${rowIndex}.items`, `${REWARD_LEVELS_PATH}.items`, items)
      })
      if (
        !Object.keys(values).length &&
        !needsItems.length &&
        !rewardItems.length &&
        !rewardLevels.length
      ) {
        return 'nothing'
      }
      setModified(true)
      return 'filled'
    },
    [addFieldRow, apiUrl, docId, dispatchFields, getDataByPath, setModified],
  )

  // Sincroniza con el formulario de Payload: al elegir otra misión, se rellena lo vacío.
  useEffect(() => {
    if (questId === lastQuestId.current) return
    lastQuestId.current = questId
    if (questId !== null) void fillEmpty(questId)
  }, [fillEmpty, questId])

  return (
    <>
      <FieldDescription path={path} description={guideStrings.admin.questDescription} />
      {questId !== null && <DofusDbFillButton onFill={() => fillEmpty(questId)} />}
    </>
  )
}
