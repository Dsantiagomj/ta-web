// La lógica del tablero en el navegador, sin React ni red (tests/unit/board-logic.test.ts).
import { breedById } from '@/lib/members/breeds'
import type { MeProfile } from '@/lib/site/me'

import { boardStrings as s } from './strings'
import type {
  BoardCharacter,
  BoardPerson,
  BoardPost,
  BoardTarget,
  Conversation,
  PlaceLink,
  ThreadMessage,
} from './types'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Cuánta gente falta, o por qué ya no se puede entrar. */
export function spotsText({ state, missing }: Pick<BoardPost, 'state' | 'missing'>): string {
  if (state === 'expired') return s.spots.expired
  if (state === 'full' || missing === 0) return s.spots.full
  return missing === 1 ? s.spots.one : s.spots.many(missing)
}

/** Cuánto le queda a un anuncio; uno caducado o completo no lo dice. */
export function leftText(post: Pick<BoardPost, 'state' | 'expiresAt'>, now: number): string | null {
  const left = Date.parse(post.expiresAt) - now
  if (post.state !== 'open' || left <= 0) return null
  if (left < HOUR) return s.left.hour
  if (left < DAY) return s.left.hours(Math.floor(left / HOUR))
  const days = Math.round(left / DAY)
  return days === 1 ? s.left.day : s.left.days(days)
}

/** «Pandawa · Niv. 200»; lo que no se sabe no sale. */
export const personText = ({ breed, level }: BoardPerson): string =>
  [breed, level && s.level(level)].filter(Boolean).join(' · ')

/** «Lin, Ocra 200», donde quién busca va en segundo lugar. */
export const authorText = ({ name, breed, level }: BoardPerson): string =>
  s.author(name, [breed, level].filter(Boolean).join(' '))

/** «Nebuloso, paso 9» o el nombre de la guía. */
export const placeText = (place: PlaceLink): string =>
  place.kind === 'step' ? s.stepOf(place.checklist, place.step) : place.name

/**
 * «Mazmorra · Nebuloso, paso 9»: qué es lo que se busca y quién lo pide: el sitio que se está viendo
 * (`here`, su dirección) o, sin él, el primer paso.
 */
export function targetText({ kind, name, places }: BoardTarget, here?: string): string {
  // La guía de una misión se llama como ella: no diría nada más.
  const named = places.filter((one) => one.kind === 'step' || one.name !== name)
  const place =
    named.find((one) => one.href === here) ?? named.find((one) => one.kind === 'step') ?? named[0]
  return [s.kinds[kind], place && placeText(place)].filter(Boolean).join(' · ')
}

/** El archivo del jefe que basta para `px` píxeles en una pantalla de dos por uno. */
export function imageSrc(image: NonNullable<BoardTarget['image']>, px: number): string {
  return image.srcSet?.find(({ width }) => width >= px * 2)?.src ?? image.src
}

/** «hace 12 min», y «ahora» por debajo del minuto o con el reloj adelantado. */
export function agoText(iso: string, now: number): string {
  const past = now - Date.parse(iso)
  if (!(past >= MINUTE)) return s.thread.ago.now
  if (past < HOUR) return s.thread.ago.minutes(Math.floor(past / MINUTE))
  if (past < DAY) return s.thread.ago.hours(Math.floor(past / HOUR))
  const days = Math.floor(past / DAY)
  return days === 1 ? s.thread.ago.yesterday : s.thread.ago.days(days)
}

/** «Van tú, Bruma y Kiwi»: quién va, con `mine` los personajes de quien mira. */
export function teamText(post: BoardPost, mine: ReadonlySet<string>): string {
  const names = [post.author, ...post.joined].map((person) =>
    mine.has(person.id) ? s.thread.team.me : person.name,
  )
  const last = names.pop()!
  if (names.length > 0) return s.thread.team.many(names.join(', '), last)
  return post.mine ? s.thread.team.onlyMe : s.thread.team.one(last)
}

export type TimelineItem =
  | { kind: 'message'; key: string; message: ThreadMessage; last: boolean }
  | { kind: 'line'; key: string; text: string }
  | { kind: 'new'; key: 'new' }

/**
 * La conversación en orden: los mensajes, cuándo entró o salió alguien del grupo y, antes de lo que
 * llegó después de `seenAt`, la línea de «Nuevo». `last` es el último mensaje de cada persona. Con
 * mensajes más viejos sin cargar, lo del grupo de antes espera a que se carguen.
 */
export function timeline(
  { messages, before, joined, left }: Conversation,
  post: BoardPost,
  mine: ReadonlySet<string>,
  seenAt: string,
): TimelineItem[] {
  const lastOf = new Map(messages.map((message) => [message.author.id, message.id]))
  const lines = [
    ...joined.map(({ person, at }) => ({
      at,
      key: `+${person.id}`,
      text: post.mine
        ? s.thread.joined.byMe(person.name)
        : mine.has(person.id)
          ? s.thread.joined.me(post.author.name)
          : s.thread.joined.other(post.author.name, person.name),
    })),
    ...left.map((at) => ({ at, key: `-${at}`, text: s.thread.left })),
  ]
  const from = before ? Date.parse(messages[0]?.createdAt ?? '') : -Infinity
  const dated: { at: number; item: TimelineItem }[] = [
    ...messages.map((message) => ({
      at: Date.parse(message.createdAt),
      item: {
        kind: 'message' as const,
        key: message.id,
        message,
        last: lastOf.get(message.author.id) === message.id,
      },
    })),
    ...lines.map(({ at, key, text }) => ({
      at: Date.parse(at),
      item: { kind: 'line' as const, key, text },
    })),
  ]
  const items = dated
    .filter(({ at }) => at >= from)
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item)
  const fresh = items.findIndex(
    (item) =>
      item.kind === 'message' &&
      !item.message.mine &&
      Date.parse(item.message.createdAt) > Date.parse(seenAt),
  )
  if (fresh >= 0) items.splice(fresh, 0, { kind: 'new', key: 'new' })
  return items
}

/**
 * Lo último que mandó el servidor, sin perder los mensajes anteriores que ya se habían cargado. Si
 * entre lo de antes y lo nuevo falta algo, vale solo lo nuevo.
 */
export function mergeConversation(old: Conversation | null, fresh: Conversation): Conversation {
  const first = fresh.messages[0]
  const at = old?.messages.findIndex(({ id }) => id === first?.id) ?? -1
  if (!old || at <= 0) return fresh
  return {
    ...fresh,
    messages: [...old.messages.slice(0, at), ...fresh.messages],
    before: old.before,
  }
}

/** Pidió entrar en el grupo con «Quiero unirme»: quien mira, o esa persona. */
export const asksIn = ({ messages }: Conversation, personId?: string): boolean =>
  messages.some(
    ({ author, mine, body }) =>
      (personId ? author.id === personId : mine) && body === s.say.joinText,
  )

/** Los personajes que pueden escribir en el tablero: los que tienen clase. */
export const charactersOf = (
  profiles: MeProfile[],
  levels: Record<string, number>,
): BoardCharacter[] =>
  profiles.flatMap(({ id, name, head, breedId, server, isDefault, readOnly }) => {
    const breed = breedById(breedId)?.name
    return breed
      ? [{ id, name, head, breed, server, level: levels[id] ?? null, isDefault, readOnly }]
      : []
  })

/** Con quién escribe en una conversación en la que ya está; `null` si no se sabe todavía. */
export function writerOf(
  post: BoardPost,
  { messages, joined }: Conversation,
  characters: BoardCharacter[],
): Pick<BoardPerson, 'name' | 'head'> | null {
  if (post.mine) return post.author
  const mine = messages.find((message) => message.mine)?.author
  const known = new Set(characters.map(({ id }) => id))
  return mine ?? joined.find(({ person }) => known.has(person.id))?.person ?? null
}

const errors = s.errors
type Action = 'publish' | 'message' | 'change' | 'report'

/** Del código del servidor a lo que se dice; con un fallo sin código, que pruebe otra vez. */
export function errorText(action: Action, status: number, code?: string): string {
  if (status === 401) return errors.signedOut
  const own: Partial<Record<string, string>> = errors[action]
  if (status === 429) return errors[action].limit
  if (status === 404 && action === 'report') return errors.report.gone
  const shared: Partial<Record<string, string | object>> = errors
  const text = code && (own[code] ?? shared[code])
  return typeof text === 'string' ? text : errors[action].failed
}
