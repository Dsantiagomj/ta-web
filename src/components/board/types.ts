// La forma de lo que devuelve /api/tablero. Es la de src/lib/board/store.ts y places.ts, repetida a
// propósito, como en los comentarios: a estas islas se llega desde la cabecera de las páginas ISR, y
// tests/unit/member-viewer-isr.test.ts cuenta también los imports de tipos.
// tests/unit/board-logic.test.ts comprueba que siguen siendo iguales.
import type { TargetKind } from '@/lib/board/rules'

export type BoardPerson = {
  id: string
  name: string
  breed: string | null
  head: string | null
  level: number | null
}

/** Alguien que escribió y aún no va en el grupo; `asked`, con «Quiero unirme». */
export type WaitingPerson = BoardPerson & { asked: boolean }

export type PlaceLink =
  | { kind: 'step'; checklist: string; step: number; name: string; href: string }
  | { kind: 'guide'; name: string; href: string }

export type BoardTarget = {
  kind: TargetKind
  ref: string
  name: string
  boss?: string
  level: number | null
  image?: { src: string; width: number; height: number; srcSet?: { src: string; width: number }[] }
  places: PlaceLink[]
}

export type BoardPost = {
  id: string
  target: BoardTarget
  author: BoardPerson
  server: string
  level: number
  needed: number
  missing: number
  joined: BoardPerson[]
  /** En los propios y abiertos, quien escribió y aún no va. */
  waiting: WaitingPerson[]
  body: string
  state: 'open' | 'full' | 'expired'
  createdAt: string
  expiresAt: string
  mine: boolean
  inside: boolean
  unread: boolean
  replied: boolean
  reported: boolean
}

/** Un sitio del tablero: un paso (su stepId) o la guía de una misión (su slug). */
export type BoardPlace = { kind: 'step' | 'guide'; ref: string }

/** El sitio que se pidió: cómo se llama y para qué se puede buscar gente en él. */
export type PlaceView = PlaceLink & { targets: BoardTarget[] }

export type BoardPage = { posts: BoardPost[]; next: string | null; place?: PlaceView }

export type PlaceSummary = {
  count: number
  faces: (string | null)[]
  mine: boolean
  unread: boolean
}

export type BoardSummary = { server: string | null; places: Record<string, PlaceSummary> }

export type ThreadMessage = {
  id: string
  author: BoardPerson
  body: string
  createdAt: string
  mine: boolean
  reported: boolean
}

export type Conversation = {
  /** Del más viejo al más nuevo. */
  messages: ThreadMessage[]
  /** El cursor de los anteriores, o `null` si no hay más. */
  before: string | null
  joined: { person: BoardPerson; at: string }[]
  /** Cuándo salió alguien del grupo, sin decir quién. */
  left: string[]
  /** El autor quitó del grupo a quien mira. */
  removed: boolean
  /** Quien mira pidió entrar con «Quiero unirme», aunque ese mensaje no se haya cargado. */
  asked: boolean
  lastReadAt: string
}

/** Un anuncio abierto; la conversación solo llega a su gente. */
export type PostDetail = { post: BoardPost; conversation: Conversation | null }

/** Lo que contesta una escritura: si no se pudo releer, solo el `id`. */
export type WriteAnswer = {
  id: string
  post?: string | BoardPost
  conversation?: Conversation | null
}

/** Un personaje de quien mira que puede escribir en el tablero: tiene clase. */
export type BoardCharacter = {
  id: string
  name: string
  head: string | null
  breed: string
  server: string | null
  level: number | null
  isDefault: boolean
  /** Sin Premium, solo el primero se puede cambiar: a los demás no se les pone servidor. */
  readOnly: boolean
}

/** Lo que se supo de un personaje al escribir: no hace falta volver a pedirlo. */
export type Learned = { level?: number; server?: string }

/** Quien mira el tablero. */
export type BoardMember = {
  premium: boolean
  characters: BoardCharacter[]
  learn: (profileId: string, learned: Learned) => void
}
