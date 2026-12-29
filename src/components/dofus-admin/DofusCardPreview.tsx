'use client'

import { useFormFields } from '@payloadcms/ui'
import type { CSSProperties } from 'react'

import { HEX_COLOR } from '@/lib/dofus-guides/color'
import { dofusGuideStrings, dofusPageStrings } from '@/lib/dofus-guides/strings'

const s = dofusGuideStrings.admin.preview

/**
 * La tarjeta del índice /guias-dofus con lo que Torre escribe en «Ficha y tarjeta» (odd/tasks/
 * panel-escritura.md, S5): el brillo del huevo en su color, el nombre, el nivel y la etiqueta,
 * como los pone `DofusGallery`. No lleva el huevo ni su lugar: el huevo lo trae el objeto Dofus
 * o el que sube, y el lugar va con el código (places.ts).
 * Va como campo `ui` y no guarda nada.
 */
export function DofusCardPreview() {
  const name = useFormFields(([fields]) => fields.name?.value)
  const level = useFormFields(([fields]) => fields.level?.value)
  const tag = useFormFields(([fields]) => fields.tag?.value)
  const color = useFormFields(([fields]) => fields.color?.value)

  const label = typeof name === 'string' && name.trim() ? name.trim() : null
  const tagLabel =
    typeof tag === 'string' && tag in dofusGuideStrings.tags
      ? dofusGuideStrings.tags[tag as keyof typeof dofusGuideStrings.tags]
      : null
  const shownLevel = typeof level === 'number' && level > 0 ? level : null
  // Un color a medias («#2a5») no pinta nada: la guía lo rechaza al guardar.
  const glow = typeof color === 'string' && HEX_COLOR.test(color) ? color : null
  const style = (glow ? { '--egg': glow } : undefined) as CSSProperties | undefined

  return (
    <section className="ta-dprev" aria-label={s.title}>
      <p className="ta-dprev__k">{s.title}</p>
      <div className="ta-dcard" style={style}>
        <span className="ta-dcard__egg" aria-hidden="true" />
        {tagLabel ? <span className="ta-dcard__tag">{tagLabel}</span> : null}
        <strong className={label ? 'ta-dcard__n' : 'ta-dcard__n ta-dcard__n--empty'}>
          {label ?? s.noName}
        </strong>
        {shownLevel ? (
          <span className="ta-dcard__m">{dofusPageStrings.level(shownLevel)}</span>
        ) : null}
      </div>
    </section>
  )
}
