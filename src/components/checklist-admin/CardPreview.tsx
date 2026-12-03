'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState, type CSSProperties } from 'react'

import { relationId } from '@/lib/admin/row-labels'
import { checklistStrings } from '@/lib/checklists/strings'
import { HEX_COLOR } from '@/lib/dofus-guides/color'

import { useApiUrl } from '../quest-guide-admin/linked-quest'
import { cardNpcStyle, fetchMediaUrl } from './card-preview'

const t = checklistStrings.panel.cardPreview

/** La dirección de una imagen de Media; se pide una vez por id, no con cada cambio del formulario. */
function useMediaUrl(id: number | null): string | null {
  const apiUrl = useApiUrl()
  const [loaded, setLoaded] = useState<{ id: number; url: string | null } | null>(null)

  // Sincroniza con la API REST de Payload, fuera de React: la dirección de la imagen elegida.
  useEffect(() => {
    if (id === null) return
    let active = true
    void fetchMediaUrl(apiUrl, id).then((url) => {
      if (active) setLoaded({ id, url })
    })
    return () => {
      active = false
    }
  }, [apiUrl, id])

  return loaded && loaded.id === id ? loaded.url : null
}

/**
 * La tarjeta de /checklists como quedará, con el encuadre del PNJ que Torre mueve en los
 * deslizadores. Lee los valores del grupo «card» del formulario y usa las mismas medidas que la
 * tarjeta real (card-preview.ts). Es un campo `ui`: no guarda nada.
 */
export function CardPreview() {
  const name = useFormFields(([fields]) => fields.name?.value)
  const sceneId = useFormFields(([fields]) => relationId(fields['card.scene']?.value))
  const npcId = useFormFields(([fields]) => relationId(fields['card.npc']?.value))
  const color = useFormFields(([fields]) => fields['card.color']?.value)
  const npcHeight = useFormFields(([fields]) => fields['card.npcHeight']?.value)
  const npcRight = useFormFields(([fields]) => fields['card.npcRight']?.value)
  const npcTop = useFormFields(([fields]) => fields['card.npcTop']?.value)
  const scene = useMediaUrl(sceneId)
  const npc = useMediaUrl(npcId)
  const valid = typeof color === 'string' && HEX_COLOR.test(color) ? color : undefined

  return (
    <aside className="ta-card-preview" aria-label={t.label}>
      <p className="ta-card-preview__k">{t.label}</p>
      <div
        className="ta-card-preview__card"
        style={valid ? ({ '--ta-card-color': valid } as React.CSSProperties) : undefined}
      >
        {scene ? (
          // eslint-disable-next-line @next/next/no-img-element -- una imagen del panel, no de la web
          <img className="ta-card-preview__scene" src={scene} alt="" />
        ) : null}
        <span
          className="ta-card-preview__npc"
          aria-hidden="true"
          style={cardNpcStyle({ npcHeight, npcRight, npcTop }) as CSSProperties}
        >
          {npc ? (
            // eslint-disable-next-line @next/next/no-img-element -- una imagen del panel, no de la web
            <img src={npc} alt="" />
          ) : (
            <svg viewBox="0 0 30 50" focusable="false">
              <circle cx="15" cy="9" r="7" />
              <path d="M5 50V26c0-6 4-10 10-10s10 4 10 10v24Z" />
            </svg>
          )}
        </span>
        <span className="ta-card-preview__shade" aria-hidden="true" />
        <span className="ta-card-preview__name">
          {typeof name === 'string' ? name : ''}
          <small>{checklistStrings.panel.context.kind}</small>
        </span>
      </div>
      <p className="field-description">{scene ? t.help : t.noScene}</p>
    </aside>
  )
}
