// La caché de datos guarda JSON, donde un mapa se queda en `{}`: los de una lectura van como pares y
// se vuelven a juntar al leer. Código puro.

type Pairs<M> = NonNullable<M> extends ReadonlyMap<infer Key, infer Value> ? [Key, Value][] : never

/** Lo leído, con los mapas de `K` como pares. */
export type StoredMaps<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: Pairs<T[P]> }

export function storeMaps<T extends object, K extends keyof T>(
  data: T,
  keys: readonly K[],
): StoredMaps<T, K> {
  const pairs = keys.map((key) => [key, [...((data[key] ?? []) as Iterable<unknown>)]])
  return { ...data, ...Object.fromEntries(pairs) }
}

/** Una entrada guardada antes de tener uno de los mapas lo da vacío. */
export function restoreMaps<T extends object, K extends keyof T>(
  stored: StoredMaps<T, K>,
  keys: readonly K[],
): T {
  const maps = keys.map((key) => [
    key,
    new Map((stored[key] ?? []) as Iterable<readonly [unknown, unknown]>),
  ])
  return { ...stored, ...Object.fromEntries(maps) } as T
}
