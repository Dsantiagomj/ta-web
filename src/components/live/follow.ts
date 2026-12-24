// Seguir la conversación abierta cuando llega un mensaje nuevo. Va aparte de live.ts porque solo se
// baja si cambia algo con una conversación a la vista.
import type { Follow } from './news'

/**
 * Lo de una parte de la página: el tablero y los intercambios siguen cada uno su conversación.
 * `below`: lo que se dice si el mensaje llega más abajo de lo que se lee.
 */
export function createFollow(below: string): { follow: Follow; unfollow: () => void } {
  let watching: MutationObserver | undefined
  const unfollow = () => watching?.disconnect()
  const follow: Follow = (thread, say) => {
    // Un panel cerrado sigue en la página: nadie lo está leyendo.
    if (!thread?.getClientRects().length) return false
    const list = thread.querySelector('.tb-msgs')
    const end = list?.lastElementChild
    if (!list || !end) return true
    const inView = end.getBoundingClientRect().top < innerHeight
    unfollow()
    const observer = (watching = new MutationObserver(() => {
      const last = list.lastElementChild
      // Lo que envía quien mira ya lo sigue la conversación. Sin `end`, el panel lo borró.
      if (!last || last === end || !end.isConnected || last.matches('[data-me]')) return
      observer.disconnect()
      if (!inView) return say(below)
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      last.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' })
    }))
    observer.observe(list, { childList: true })
    return true
  }
  return { follow, unfollow }
}
