// El ancla de /metalogros que abre una zona (metalogros-zones.ts). Squarespace borraba la «ñ» del
// slug (montaña → montaa), así que los enlaces viejos llevan esa ancla. Cada fila lista sus
// otras formas (data-aliases, de slugAliases en src/lib/redirects/lost-letters.ts) y el ancla
// vieja abre la misma zona; la isla reescribe entonces la URL al ancla de ahora.

/**
 * La zona de un hash de la URL, y si hay que reescribirlo. `zones` lleva cada ancla y cada
 * alias a su ancla de ahora. Null si el hash no es de ninguna zona.
 */
export function zoneForHash(
  hash: string,
  zones: ReadonlyMap<string, string>,
): { anchor: string; rewrite: boolean } | null {
  let key: string
  try {
    key = decodeURIComponent(hash.replace(/^#/, ''))
  } catch {
    return null
  }
  const anchor = key ? zones.get(key) : undefined
  return anchor === undefined ? null : { anchor, rewrite: hash !== `#${anchor}` }
}
