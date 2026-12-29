import { showToast } from '@/components/ui/toast'

/** El aviso de abajo: si se copió el /travel o si hay que escribirlo. */
export const sayCopied = (travel: string, ok: boolean) =>
  showToast(ok ? `Copiado: ${travel}` : `Escribe ${travel} en el chat`)
