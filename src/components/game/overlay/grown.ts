import { OVERLAY_GROWN_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText, removeKey } from '@/lib/browser-storage/storage'

// Chrome recuerda el tamaño de la ventana de Picture-in-Picture al cerrarla. Hasta v1.24.0 la
// captura grande agrandaba la ventana y esta marca quedaba puesta si se cerraba así: la
// siguiente se abre a su tamaño de siempre y la marca se quita.

/** Si la última ventana se cerró agrandada; quita la marca. */
export function takeGrown(host: Window): boolean {
  const storage = localStore(host)
  const grown = readText(storage, OVERLAY_GROWN_KEY) != null
  // Si no se puede quitar, cuenta como que no estaba.
  return removeKey(storage, OVERLAY_GROWN_KEY) && grown
}
