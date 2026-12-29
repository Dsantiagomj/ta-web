// La cámara del mapa del mundo, la misma en /metalogros y en la página de un logro
// (docs/agents/design/achievements-dofus.md, Metalogros index). Código puro, sin imports: lo usan
// las islas.

/** Dónde mira: el centro, en unidades del mapa (./worlds: 10000 × 9664), y el ancho que se ve. */
export type View = readonly [x: number, y: number, width: number]

export interface Size {
  width: number
  height: number
}

/** Cuánto se aleja para viajar: más alto, más se aleja. */
const RHO = 1.35

/**
 * El viaje entre dos vistas: se aleja, viaja y se acerca (Van Wijk y Nuij, la cuenta de
 * d3.interpolateZoom). `length` es lo largo que se siente y `at` la vista en cada parte, de 0 a 1.
 */
export function flight(from: View, to: View): { length: number; at: (part: number) => View } {
  const [ax, ay, aw] = from
  const [bx, by, bw] = to
  const [dx, dy] = [bx - ax, by - ay]
  const far = Math.hypot(dx, dy)
  if (far < 1) {
    const length = Math.log(bw / aw) / RHO
    return {
      length: Math.abs(length),
      at: (part) => [ax + part * dx, ay + part * dy, aw * Math.exp(RHO * part * length)],
    }
  }
  const spread = RHO ** 4 * far ** 2
  const begin = (bw ** 2 - aw ** 2 + spread) / (2 * aw * RHO ** 2 * far)
  const end = (bw ** 2 - aw ** 2 - spread) / (2 * bw * RHO ** 2 * far)
  const r0 = -Math.asinh(begin)
  const length = (-Math.asinh(end) - r0) / RHO
  return {
    length,
    at: (part) => {
      const r = RHO * part * length + r0
      const moved = (aw / (RHO ** 2 * far)) * (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0))
      return [ax + moved * dx, ay + moved * dy, (aw * Math.cosh(r0)) / Math.cosh(r)]
    },
  }
}

/** Lo que tarda un viaje, en milisegundos. */
export const flightMs = (length: number) => Math.min(1100, Math.max(480, length * 560))

// Sale enseguida y frena largo. La cámara va por JavaScript y lo que viaja con ella (la figura,
// el panel) por CSS: con la misma curva se mueven como una sola cosa.
const [X1, Y1, X2, Y2] = [0.4, 0, 0.1, 1]
export const GLIDE_CSS = `cubic-bezier(${X1}, ${Y1}, ${X2}, ${Y2})`

const bezier = (a: number, b: number, t: number) =>
  3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3

/** La parte del viaje que lleva a esa parte del tiempo, las dos de 0 a 1. */
export function glide(time: number): number {
  if (time <= 0) return 0
  if (time >= 1) return 1
  let [low, high] = [0, 1]
  for (let i = 0; i < 18; i += 1) {
    const middle = (low + high) / 2
    if (bezier(X1, X2, middle) < time) low = middle
    else high = middle
  }
  return bezier(Y1, Y2, (low + high) / 2)
}

/** El píxel de la ventana donde cae un punto del mapa. */
export function place([x, y, width]: View, box: Size, point: readonly number[]): [number, number] {
  const scale = box.width / width
  return [box.width / 2 + (point[0]! - x) * scale, box.height / 2 + (point[1]! - y) * scale]
}
