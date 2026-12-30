// El camino de puntos hasta un Dofus: en el índice /guias-dofus pasa por cada parada y, si el huevo
// está al lado, termina en él (DofusScene); en su guía, por los pies de quien da cada misión
// (path-island.ts). Geometría pura.

/** Lo que se lleva andado cambió (path-progress.ts): la guía vuelve a dibujar su camino. */
export const WALKED_EVENT = 'dofus-walked'

export type Point = readonly [x: number, y: number]

/** Un punto del trazo; con `jump` empieza un tramo nuevo, sin raya hasta él. */
export type TrailPoint = Point | readonly [x: number, y: number, jump: true]

/** El `d` del trazo que pasa por unos puntos, en curvas que salen y llegan en vertical. */
export function throughPoints(points: readonly TrailPoint[]): string {
  let from: TrailPoint | undefined
  let path = ''
  for (const to of points) {
    if (!from || to[2]) path += `M${to[0]} ${to[1]}`
    else {
      const half = (to[1] - from[1]) / 2
      path += `C${from[0]} ${from[1] + half} ${to[0]} ${to[1] - half} ${to[0]} ${to[1]}`
    }
    from = to
  }
  return path
}

/** El `d` del trazo por los centros de las paradas; `egg`, el centro y el ancho del huevo. */
export function trail(stops: readonly Point[], egg?: { center: Point; width: number }): string {
  const from = stops.at(-1)
  if (!from) return ''
  const path = throughPoints(stops)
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
