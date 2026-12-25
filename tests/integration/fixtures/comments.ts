import { createComment as saveComment } from '@/lib/comments/store'

/** Un comentario ya guardado, de alguien que puede comentar. */
export async function createComment(...args: Parameters<typeof saveComment>) {
  const saved = await saveComment(...args)
  if (!saved) throw new Error('El autor de la prueba está bloqueado')
  return saved
}
