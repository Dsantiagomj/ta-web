// Los personajes por servidor (DESIGN.md, Several characters): los de /cuenta/personaje y, cuando
// son muchos, los de la escena de la cuenta (`CharacterPicker`). «Progreso de» no los agrupa.

export interface ServerGroup<T> {
  /** `null` para uno de antes de pedir el servidor, que aún no lo tiene. */
  server: string | null
  list: T[]
}

/**
 * Primero los que no tienen servidor, porque les falta un dato; luego el servidor del personaje
 * activo y los demás por orden alfabético. Dentro de cada uno, el orden en que llegan.
 */
export function serverGroups<T extends { id: string; server: string | null }>(
  characters: T[],
  activeId: string | null,
): ServerGroup<T>[] {
  const byServer = new Map<string | null, T[]>()
  for (const character of characters) {
    const list = byServer.get(character.server)
    if (list) list.push(character)
    else byServer.set(character.server, [character])
  }
  const first = characters.find((c) => c.id === activeId)?.server ?? null
  return [...byServer]
    .map(([server, list]) => ({ server, list }))
    .sort((a, b) => {
      if (a.server === null) return -1
      if (b.server === null) return 1
      if (a.server === first) return -1
      if (b.server === first) return 1
      return a.server.localeCompare(b.server, 'es')
    })
}
