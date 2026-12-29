import { showToast } from '@/components/ui/toast'

/** El aviso de abajo: si se copió o qué hacer si no. Un /travel va en el chat; lo demás es un objeto. */
export const sayCopied = (text: string, ok: boolean) =>
  showToast(
    ok
      ? `Copiado: ${text}`
      : text.startsWith('/')
        ? `Escribe ${text} en el chat`
        : `No se pudo copiar. Busca «${text}» en el juego.`,
  )
