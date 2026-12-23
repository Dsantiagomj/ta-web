// El cursor de una lista que va de lo más nuevo a lo más viejo: la fecha y el id de la última fila
// de la página, `<ms>_<uuid>`.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value)

/** 10000-01-01T00:00:00Z en ms. */
const LAST_POSTGRES_MS = 253_402_300_800_000

export const encodeCursor = (createdAt: Date, id: string) => `${createdAt.getTime()}_${id}`

export function decodeCursor(cursor: string | null | undefined): { at: Date; id: string } | null {
  const match = /^(\d{1,15})_([0-9a-f-]{36})$/i.exec(cursor ?? '')
  if (!match || !isUuid(match[2])) return null
  const at = Number(match[1])
  // Postgres no guarda años de cinco cifras: un cursor más allá del año 9999 no vale.
  return at < LAST_POSTGRES_MS ? { at: new Date(at), id: match[2] } : null
}
