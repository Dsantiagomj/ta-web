import { NEWS_SEEN_KEY } from '@/lib/browser-storage/news-keys'
import { localStore, readText, writeText } from '@/lib/browser-storage/storage'

/** En <html>, el día de lo último mientras no se ha visto: enciende el punto de la cabecera. */
export const NEWS_ATTRIBUTE = 'data-news'

/**
 * Quien abre lo último en la cabecera ya lo vio: el punto se apaga. Lo que vio en /novedades no
 * cambia, así que allí lo nuevo se sigue señalando (components/news/seen-script.ts).
 */
export function seeLatestNews(): void {
  const html = document.documentElement
  const latest = html.getAttribute(NEWS_ATTRIBUTE)
  if (!latest) return
  html.removeAttribute(NEWS_ATTRIBUTE)
  const storage = localStore()
  const page = readText(storage, NEWS_SEEN_KEY)?.split(' ')[1] ?? latest
  writeText(storage, NEWS_SEEN_KEY, `${latest} ${page}`)
}
