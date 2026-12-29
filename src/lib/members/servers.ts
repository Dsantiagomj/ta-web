// Los servidores de Dofus 3 en los que un jugador puede crear personaje hoy (DofusDB
// `/servers`, tipos de juego `selectableByPlayer`). Una sola fuente para servidor y cliente:
// sin imports de servidor. Se guarda el nombre tal cual; si Ankama abre o cierra uno, se
// cambia esta lista (los perfiles con un servidor que ya no está lo conservan).
export const SERVERS = [
  'Brial',
  'Dakal',
  'Draconiros',
  'Hell Mina',
  'Imagiro',
  'Kourial',
  'Mikhal',
  'Orukam',
  'Rafal',
  'Salar',
  'Sombra',
  'Tal Kasha',
  'Tylezia',
] as const

export type Server = (typeof SERVERS)[number]

/** Los monocuenta: el juego no deja conectar dos personajes a la vez, así que no hay equipo. */
const MONO = new Set<string>(['Dakal', 'Draconiros', 'Kourial', 'Mikhal'] satisfies Server[])

/** `true` si en ese servidor se puede jugar con varios personajes a la vez. */
export const isMultiAccount = (server: string | null): server is Server =>
  isServer(server) && !MONO.has(server)

const KNOWN = new Set<string>(SERVERS)

/** `true` solo para el nombre exacto de un servidor de la lista. */
export const isServer = (value: unknown): value is Server =>
  typeof value === 'string' && KNOWN.has(value)
