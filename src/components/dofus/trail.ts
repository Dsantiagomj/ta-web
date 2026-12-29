// El camino de puntos del índice /guias-dofus: pasa por cada parada y, si el huevo está al lado,
// termina en él. Geometría pura; lo mide y lo pinta DofusScene.

export type Point = readonly [x: number, y: number]

/** El `d` del trazo por los centros de las paradas; `egg`, el centro y el ancho del huevo. */
export function trail(stops: readonly Point[], egg?: { center: Point; width: number }): string {
  const [first, ...rest] = stops
  if (!first) return ''
  let from = first
  let path = `M${first[0]} ${first[1]}`
  for (const to of rest) {
    const half = (to[1] - from[1]) / 2
    path += `C${from[0]} ${from[1] + half} ${to[0]} ${to[1] - half} ${to[0]} ${to[1]}`
    from = to
  }
  if (!egg) return path
  // Llega al pie del huevo por debajo, no a su centro: el huevo tapa el final.
  const x = egg.center[0] + egg.width * 0.14
  const y = egg.center[1] + egg.width * 0.38
  const low = Math.max(from[1], y) + 46
  return `${path}C${from[0] - egg.width * 0.1} ${low} ${x + egg.width * 0.45} ${y + 40} ${x} ${y}`
}

/** Cuánto se aparta cada parada a la derecha, de 0 a 1: un zigzag suave que vuelve cada seis. */
export const sway = (index: number) =>
  Number(((1 - Math.cos((index * Math.PI) / 3)) / 2).toFixed(2))
