// Con qué permisos lee el sitio de Payload (AGENTS.md, Payload rules): siempre los de quien mira.
import type { User } from '@/payload-types'

/** Un visitante: solo lo publicado, también de lo que enlaza un borrador. */
export const VISITOR = { draft: false, overrideAccess: false } as const

export interface PreviewOptions {
  /**
   * Vista previa desde el panel: el último borrador, también En preparación, con los permisos del
   * usuario. Sin usuario no hay borradores: el permiso de lectura solo deja ver lo publicado.
   */
  preview?: { user: User | null }
}

/** El documento de una página: el borrador de su vista previa o, sin ella, lo de un visitante. */
export const readAccess = (preview: PreviewOptions['preview']) =>
  preview ? ({ draft: true, user: preview.user, overrideAccess: false } as const) : VISITOR
