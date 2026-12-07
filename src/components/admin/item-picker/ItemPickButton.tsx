'use client'

import { useField } from '@payloadcms/ui'
import type { RelationshipFieldClientProps } from 'payload'
import { useState } from 'react'

import { itemPickerStrings } from '@/lib/admin/item-picker-strings'

import { ItemPicker } from './ItemPicker'

type Props = Pick<RelationshipFieldClientProps, 'field' | 'path' | 'readOnly'>

/**
 * Debajo de un campo de objeto (`afterInput`): «Buscar en DofusDB» abre el selector que busca
 * cualquier objeto del juego por su nombre. Al elegirlo, el servidor lo guarda con su icono (si
 * no estaba) y el campo apunta a él. No guarda el documento: eso lo hace Torre, como siempre.
 */
export function ItemPickButton({ field, path, readOnly }: Props) {
  const { setValue, disabled } = useField<number | null>({ path: path ?? field.name })
  const [open, setOpen] = useState(false)

  if (readOnly || disabled) return null
  return (
    <div className="ta-pick-item">
      <button
        type="button"
        className="btn btn--style-secondary btn--size-small"
        onClick={() => setOpen(true)}
      >
        {itemPickerStrings.button}
      </button>
      <ItemPicker
        open={open}
        onPick={(item) => {
          setValue(item.id)
          setOpen(false)
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  )
}
