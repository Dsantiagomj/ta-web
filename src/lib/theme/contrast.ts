// Contraste WCAG entre dos colores y el color de Torre aclarado u oscurecido lo justo para leerse
// sobre un fondo. Código puro: tests/unit/contrast.test.ts.

type Rgb = [number, number, number]

function parse(hex: string | null | undefined): Rgb | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex?.trim() ?? '')
  if (!match) return null
  const digits =
    match[1].length === 3
      ? [...match[1]].map((digit) => digit + digit).join('')
      : match[1].toLowerCase()
  return [0, 2, 4].map((at) => parseInt(digits.slice(at, at + 2), 16)) as Rgb
}

const toHex = (rgb: Rgb) =>
  `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`

function luminance([r, g, b]: Rgb): number {
  const linear = (channel: number) => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

const ratio = (a: Rgb, b: Rgb) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/** El contraste WCAG 2.x entre dos colores hexadecimales. */
export function contrastRatio(a: string, b: string): number {
  const x = parse(a)
  const y = parse(b)
  if (!x || !y) throw new Error(`Color no válido: ${x ? b : a}`)
  return ratio(x, y)
}

const mix = (from: Rgb, to: Rgb, amount: number): Rgb =>
  from.map((channel, index) => channel + (to[index] - channel) * amount) as Rgb

/** El color mezclado con `toward` lo justo (en pasos del 2 %) para llegar a `target` sobre `on`. */
function readable(color: Rgb, toward: Rgb, on: Rgb, target: number): string {
  for (let step = 0; step <= 50; step += 1) {
    const candidate = mix(color, toward, step / 50)
    const rounded = parse(toHex(candidate))!
    if (ratio(rounded, on) >= target) return toHex(rounded)
  }
  return toHex(toward)
}

/**
 * Un color de Torre en cada modo, aclarado en el oscuro u oscurecido en el claro lo justo para
 * llegar a `target` sobre el fondo de ese modo; undefined sin un color válido.
 */
export function contrastedColor(
  color: string | null | undefined,
  on: { dark: string; light: string },
  target: number,
): { dark: string; light: string } | undefined {
  const rgb = parse(color)
  if (!rgb) return undefined
  return {
    dark: readable(rgb, [255, 255, 255], parse(on.dark)!, target),
    light: readable(rgb, [0, 0, 0], parse(on.light)!, target),
  }
}
