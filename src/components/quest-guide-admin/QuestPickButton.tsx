'use client'

import { useDocumentInfo, useField, useFormInitializing } from '@payloadcms/ui'
import { useSearchParams } from 'next/navigation'
import type { RelationshipFieldClientProps } from 'payload'
import { useEffect, useRef, useState } from 'react'

import { QuestPicker } from '@/components/admin/quest-picker/QuestPicker'
import { achievementStrings } from '@/lib/achievements/strings'
import { guideStrings } from '@/lib/guides/strings'

type Props = Pick<RelationshipFieldClientProps, 'field' | 'path' | 'readOnly'>

const picker = achievementStrings.editor.picker

/** El id de misión que trae «Crear guía» desde el editor de un logro (`?quest=`), o null. */
export function questFromSearch(param: string | null): number | null {
  const id = Number(param)
  return Number.isInteger(id) && id > 0 ? id : null
}

/**
 * Debajo de «Misión de DofusDB» (`afterInput`): «Buscar la misión» abre el selector que dice
 * nivel, zona y logro de cada misión (S4). Al crear una guía desde «Crear guía» de un logro,
 * elige sola la misión de la dirección; QuestAutofill rellena lo demás como si la eligiera Torre.
 * Con la misión ya fijada (lockedOnceSet) no aparece.
 */
export function QuestPickButton({ field, path, readOnly }: Props) {
  const { value, setValue, disabled } = useField<number | null>({ path: path ?? field.name })
  const { id: docId } = useDocumentInfo()
  // Mientras Payload monta el formulario, lo que se escriba en él se pierde: se espera.
  const initializing = useFormInitializing()
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const usedLink = useRef(false)

  // URL del navegador: «Crear guía» de un logro abre esta página con ?quest=<id>.
  useEffect(() => {
    if (initializing || usedLink.current || docId || value) return
    const quest = questFromSearch(searchParams.get('quest'))
    if (quest === null) return
    usedLink.current = true
    setValue(quest)
  }, [docId, initializing, searchParams, setValue, value])

  if (readOnly || disabled) return null
  return (
    <div className="ta-pick-quest">
      <button
        type="button"
        className="btn btn--style-secondary btn--size-small"
        onClick={() => setOpen(true)}
      >
        {guideStrings.admin.pickQuest}
      </button>
      <QuestPicker
        open={open}
        title={picker.titles.guide}
        description={picker.descriptions.guide}
        onPick={(quest) => {
          setValue(quest)
          setOpen(false)
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  )
}
