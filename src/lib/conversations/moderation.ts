// Lo común a las colas del panel que enseñan conversaciones privadas, la del tablero (C1) y la de los
// intercambios (C2): solo lo reportado o lo oculto, de lo más nuevo a lo más viejo, con unos pocos
// mensajes de alrededor. Qué es cada cosa, quién la escribió y qué se decide con ella sigue en cada
// una. Solo lo importa la moderación del panel, que comprueba el permiso.
import { sql, type SQL } from '@payloadcms/db-postgres/drizzle'
import type { PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

/** Sin «Todos»: lo que nadie reportó son conversaciones privadas. */
export type PrivateTab = 'reported' | 'hidden'
export type QueuePage = { limit?: number; offset?: number }

/** Un mensaje de los de alrededor; `after`, si va después del que se mira. */
export type Near = { id: string; name: string; body: string; after: boolean }
/** Cuántos mensajes de contexto se enseñan a cada lado del reportado. */
export const AROUND = 2

/** Lo que se lee primero de cada cosa de la cola: de qué tipo es, cuál y de cuándo. */
export const queueRow = <Kind extends string>(
  kind: Kind,
  { id, createdAt }: { id: PgColumn; createdAt: PgColumn },
) => ({
  kind: sql<Kind>`${sql.raw(`'${kind}'`)}`.as('kind'),
  id: sql<string>`${id}`.as('id'),
  at: sql<Date>`${createdAt}`.as('at'),
})

/** De lo más nuevo a lo más viejo. Por número de columna, que es lo que admite una unión. */
export const NEWEST_FIRST = [sql`3 desc`, sql`2 desc`] as const

/** Cada cosa de la página con todo lo suyo, en el mismo orden. */
export async function queueItems<Kind extends string, Item extends { kind: Kind; id: string }>(
  found: { kind: Kind; id: string }[],
  read: Record<Kind, (ids: string[]) => Promise<Item[]>>,
): Promise<Item[]> {
  const kinds = Object.keys(read) as Kind[]
  const items = await Promise.all(
    kinds.map((kind) => read[kind](found.filter((one) => one.kind === kind).map(({ id }) => id))),
  )
  const byId = new Map(items.flat().map((item) => [`${item.kind}:${item.id}`, item]))
  // Lo borrado entre las dos lecturas ya no está.
  return found.flatMap(({ kind, id }) => byId.get(`${kind}:${id}`) ?? [])
}

type Message<Parent extends string> = Record<'id' | 'createdAt' | 'body' | Parent, PgColumn>

/**
 * Que un mensaje sea de los de justo antes, o justo después, de `about` en su conversación (la columna
 * `parent`): también los ocultos, pero no lo que no tiene texto.
 */
export function beside<Parent extends string>(
  message: Message<Parent>,
  about: Message<Parent>,
  parent: Parent,
  after: boolean,
): SQL {
  const side = after ? sql`>` : sql`<`
  const order = after ? sql`asc` : sql`desc`
  const m = ({ name }: PgColumn) => sql`m.${sql.identifier(name)}`
  const [id, at] = [m(message.id), m(message.createdAt)]
  // Lo primero acota a su conversación: sin ello se mirarían todos los mensajes guardados.
  return sql`${message[parent]} = ${about[parent]} and ${message.id} in (
    select ${id} from ${message.id.table} m
    where ${m(message[parent])} = ${about[parent]} and ${m(message.body)} is not null
      and (${at}, ${id}) ${side} (${about.createdAt}, ${about.id})
    order by ${at} ${order}, ${id} ${order} limit ${AROUND})`
}

/** Los de antes y los de después, con lo que sepa leer cada conversación. */
export const bothSides = async <Row>(near: (after: boolean) => Promise<Row[]>): Promise<Row[]> =>
  (await Promise.all([near(false), near(true)])).flat()
