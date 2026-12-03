'use client'

import { useFormFields } from '@payloadcms/ui'
import type { FieldDescriptionClientProps } from 'payload'

import { panelStrings } from '@/lib/admin/strings'

import { segmentKindHelp } from './step-preview'

/**
 * Bajo el tipo de un tramo del texto: qué hace ese tipo y, mientras Torre aprende los nombres
 * nuevos, cómo se llamaba antes («Antes: «Detente aquí»»). Lee el valor actual del select.
 */
export function SegmentKindHelp({ path }: Pick<FieldDescriptionClientProps, 'path'>) {
  const kind = useFormFields(([fields]) => fields[path]?.value)
  const guide = segmentKindHelp(kind)
  if (!guide) return null
  return (
    <div className="field-description ta-kind-help">
      <span>{guide.help}</span>
      {guide.was ? (
        <em className="ta-kind-help__was">{panelStrings.options.was(guide.was)}</em>
      ) : null}
    </div>
  )
}
