// Dos pestañas que marcan casi a la vez. Leer, cambiar y guardar en localStorage no es una sola
// operación entre pestañas: la segunda puede guardar sin haber visto la marca de la primera, y la
// pisa. Aquí cada pestaña recuerda unos segundos lo que guardó. Cuando otra guarda, mira en lo
// guardado (`Trail`, store.ts) si quien escribió había visto lo suyo; si no, lo vuelve a poner con
// `mergeProgress`.
//
// Lo que otra pestaña quitó sabiéndolo (restaurar una copia, borrar el progreso, desmarcar) lleva
// dentro el guardado de esta, así que no vuelve. Tampoco vuelve a otro progreso: otro personaje, lo
// apartado al entrar o el navegador ya vacío al cerrar sesión. Las pestañas no se responden sin
// fin: solo escribe la que ve que falta lo suyo, y cada guardado lleva dentro los que ya vio.
import { pageStorage, readText } from '@/lib/browser-storage/storage'
import { changedEntries, fromEntries } from '@/lib/progress-sync/entries'
import { latest, readState } from '@/lib/progress-sync/queue'

import { mergeProgress } from './merge'
import {
  onProgressWrite,
  ownEntry,
  parseProgress,
  PROGRESS_KEY,
  tabName,
  trailOf,
  updateProgress,
  type Trail,
} from './store'

/**
 * Cuánto se recuerda lo guardado. El choque se ve en milisegundos, y en unos cientos con la máquina
 * cargada; una página que estuvo dormida no debe devolver lo suyo de antes.
 */
const REMEMBER_MS = 10_000

interface Write {
  at: number
  before: string | null
  after: string
  /** Lo que dice `after` de él: su número y de qué progreso es (`Trail`). */
  number: number
  book: string | undefined
  /** El personaje al que iba; sin sesión, ninguno. */
  of: string | undefined
  /** Otra pestaña guardó encima sin haberlo visto. */
  lost: boolean
}
let mine: Write[] = []
let watching = false

const profile = () => readState(pageStorage).profile
const numberIn = ({ w }: Trail) => ownEntry(w, tabName()) ?? 0

/** Lo reciente de esta pestaña, mirando si `text` se guardó habiéndolo visto. */
function checked(text: string | null): Write[] {
  const trail = trailOf(text)
  // Sin apuntes no se sabe: otra versión de la web, o el navegador vaciado al cerrar sesión.
  if (!trail.w) return []
  return mine
    .filter((write) => Math.abs(Date.now() - write.at) < REMEMBER_MS)
    .map((write) => ({
      ...write,
      lost: write.lost || write.number > numberIn(trail),
    }))
}

/** Desde ahora recuerda lo que guarda esta pestaña. Lo llama cada vista (follow.ts). */
export function watchWrites(): void {
  if (watching) return
  watching = true
  onProgressWrite((before, after, _storage, saved) => {
    if (!saved) return
    // Si lo que había ya pisaba lo suyo, se mira ahora: con este guardado encima no se notaría. El
    // aviso de la otra pestaña está por llegar, y entonces se recupera.
    const trail = trailOf(after)
    mine = [
      ...checked(before),
      {
        at: Date.now(),
        before,
        after,
        number: numberIn(trail),
        book: trail.b,
        of: profile(),
        lost: false,
      },
    ]
  })
}

/** Otra pestaña ha guardado: si no había visto lo último de esta, lo vuelve a poner. */
export function rescueMarks(): void {
  if (mine.length === 0) return
  const text = readText(pageStorage, PROGRESS_KEY)
  if (text === undefined) return
  const { b } = trailOf(text)
  const now = profile()
  mine = checked(text).filter((write) => write.book === b && (!write.of || write.of === now))
  const lost = mine.filter((write) => write.lost)
  if (lost.length === 0) return
  const marks = fromEntries(
    latest(lost.flatMap((l) => changedEntries(parseProgress(l.before), parseProgress(l.after)))),
  )
  const { migrated } = parseProgress(lost.at(-1)!.after)
  const back = updateProgress(pageStorage, (current) => {
    const merged = mergeProgress(current, { ...marks, migrated })
    return changedEntries(current, merged).length > 0 ? merged : current
  })
  // Si no cabe, se vuelve a intentar con el próximo aviso. Si lo guardado ya lo dice de otra forma,
  // no se vuelve a mirar.
  if (back) mine = mine.filter((write) => !write.lost)
}
