// Dónde se pone cada figura en el mapa del equipo: su paso, sin tapar a otra. Sin imports: lo usan el
// servidor, para el ejemplo (Team.tsx), y la isla, para el equipo de verdad (team-real.ts).

/** Lo que se ve del mapamundi, en sus píxeles: el resto es mar. */
export const FRAME = { x: 250, y: 0, width: 9300, height: 6900 }
/** Con más, van más pequeños y su rótulo es solo el nombre (checklists-index.css, [data-many]). */
export const FEW = 4
/** A cuánto prueba a cada lado si su sitio está cogido, del más cercano al más lejano. */
const ASIDE = [0, 1, -1, 2, -2, 3, -3]

type Point = readonly [x: number, y: number]

/** `[izquierda, arriba]` de cada uno, en tanto por ciento del mapa, en el orden de `points`. */
export function mapSpots(points: readonly Point[]): [number, number][] {
  // Lo que ocupa una figura con su rótulo.
  const room = { width: points.length > FEW ? 1350 : 1600, height: 1350 }
  const placed: Point[] = []
  return points.map((point) => {
    // Dentro del marco, con sitio para la figura, que se apoya en su punto.
    const inside = (left: number, top: number): Point => [
      Math.min(Math.max(left, FRAME.x + 800), FRAME.x + FRAME.width - 800),
      Math.min(Math.max(top, 1700), FRAME.height - 350),
    ]
    const [x, y] = inside(...point)
    const tries = ASIDE.flatMap((up) =>
      ASIDE.map((side) => ({ cost: Math.abs(side) + Math.abs(up) * 1.1, side, up })),
    ).sort((a, b) => a.cost - b.cost)
    const free = tries
      .map(({ side, up }) => inside(x + side * room.width, y + up * room.height))
      .find((spot) =>
        placed.every(
          ([px, py]) =>
            Math.abs(px - spot[0]) >= room.width || Math.abs(py - spot[1]) >= room.height,
        ),
      )
    const [left, top] = free ?? [x, y]
    placed.push([left, top])
    const percent = (value: number) => Math.round(value * 1000) / 10
    return [percent((left - FRAME.x) / FRAME.width), percent((top - FRAME.y) / FRAME.height)]
  })
}
