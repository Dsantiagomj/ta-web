import type { CSSProperties } from 'react'

/** El color de un Dofus en `--egg`, de donde lo leen los brillos y los bordes de checklist.css. */
export const eggStyle = (color?: string) =>
  (color ? { '--egg': color } : undefined) as CSSProperties | undefined
