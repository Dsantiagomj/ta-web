// De los píxeles de una captura a la imagen que mejor lee Tesseract. Sin DOM: corre en un worker
// (prepare.worker.ts) y en las pruebas.

/** Safari en el iPhone no pinta un canvas más grande. */
const MAX_PIXELS = 16_000_000

/** Cuánto se amplía una captura: la letra del juego queda en unos 40 px. */
export const scaleFor = (width: number, height: number): number =>
  Math.min(3.5, 4000 / width, Math.sqrt(MAX_PIXELS / (width * height)))

/** El lado del bloque con el que se mide el fondo, ya ampliado: algo más que una fila de la lista. */
const BLOCK = 56
/** Cuánto se separa el texto de su fondo. */
const CONTRAST = 2.4

/** Mitchell-Netravali. Uno más nítido se come letras en las capturas guardadas en JPEG. */
const mitchell = (x: number): number =>
  x < 1
    ? (7 * x ** 3 - 12 * x ** 2 + 16 / 3) / 6
    : x < 2
      ? ((-7 / 3) * x ** 3 + 12 * x ** 2 - 20 * x + 32 / 3) / 6
      : 0

/** De qué píxeles de una línea sale cada píxel nuevo, y con cuánto peso. */
function weights(from: number, to: number) {
  const scale = to / from
  const reach = Math.max(1, 1 / scale)
  const taps = Math.ceil(4 * reach) + 1
  const source = new Int32Array(to * taps)
  const weight = new Float32Array(to * taps)
  for (let i = 0; i < to; i++) {
    const center = (i + 0.5) / scale - 0.5
    const first = Math.ceil(center - 2 * reach)
    let sum = 0
    for (let j = 0; j < taps; j++) {
      const value = mitchell(Math.abs(first + j - center) / reach)
      source[i * taps + j] = Math.min(from - 1, Math.max(0, first + j))
      weight[i * taps + j] = value
      sum += value
    }
    for (let j = 0; j < taps; j++) weight[i * taps + j]! /= sum
  }
  return { taps, source, weight }
}

/**
 * En gris y al tamaño pedido. A mano, y no con el canvas, porque cada navegador amplía a su manera
 * y el lector perdía filas en Firefox.
 */
function resizeGray(rgba: Uint8ClampedArray, w0: number, h0: number, w: number, h: number) {
  const across = weights(w0, w)
  const down = weights(h0, h)
  const half = new Float32Array(w * h0)
  const line = new Float32Array(w0)
  for (let y = 0; y < h0; y++) {
    for (let x = 0, p = y * w0 * 4; x < w0; x++, p += 4)
      line[x] = (rgba[p]! * 77 + rgba[p + 1]! * 150 + rgba[p + 2]! * 29) / 256
    for (let x = 0; x < w; x++) {
      let value = 0
      for (let t = x * across.taps, end = t + across.taps; t < end; t++)
        value += line[across.source[t]!]! * across.weight[t]!
      half[y * w + x] = value
    }
  }
  const gray = new Uint8ClampedArray(w * h)
  const row = new Float32Array(w)
  for (let y = 0; y < h; y++) {
    row.fill(0)
    for (let t = y * down.taps, end = t + down.taps; t < end; t++) {
      const weight = down.weight[t]!
      if (weight === 0) continue
      for (let x = 0, p = down.source[t]! * w; x < w; x++, p++) row[x]! += half[p]! * weight
    }
    gray.set(row, y * w)
  }
  return gray
}

/** El gris medio de cada bloque de la imagen. */
function blockMeans(gray: Uint8ClampedArray, w: number, h: number) {
  const across = Math.ceil(w / BLOCK)
  const down = Math.ceil(h / BLOCK)
  const sum = new Float64Array(across * down)
  const count = new Uint32Array(across * down)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const block = Math.floor(y / BLOCK) * across + Math.floor(x / BLOCK)
      sum[block]! += gray[y * w + x]!
      count[block]! += 1
    }
  return { across, down, mean: Float32Array.from(sum, (value, i) => value / count[i]!) }
}

/**
 * La captura (`w0` × `h0`) lista para leer, en RGBA de `w` × `h`: en gris, menos el gris medio de
 * alrededor, y en negativo. Restar el fondo es lo que deja leer la fila seleccionada y el texto
 * sobre las tarjetas verdes de los logros.
 */
export function prepare(
  rgba: Uint8ClampedArray,
  w0: number,
  h0: number,
  w: number,
  h: number,
): Uint8ClampedArray<ArrayBuffer> {
  const gray = resizeGray(rgba, w0, h0, w, h)
  const { across, down, mean } = blockMeans(gray, w, h)
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    // Entre los cuatro bloques más cercanos, para que no se note el borde de cada uno.
    const fy = Math.max(0, Math.min(down - 1, y / BLOCK - 0.5))
    const top = Math.floor(fy)
    const bottom = Math.min(down - 1, top + 1)
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(across - 1, x / BLOCK - 0.5))
      const left = Math.floor(fx)
      const right = Math.min(across - 1, left + 1)
      const tx = fx - left
      const above = mean[top * across + left]! * (1 - tx) + mean[top * across + right]! * tx
      const below = mean[bottom * across + left]! * (1 - tx) + mean[bottom * across + right]! * tx
      const around = above + (below - above) * (fy - top)
      const p = (y * w + x) * 4
      out[p] = out[p + 1] = out[p + 2] = 255 - (gray[y * w + x]! - around) * CONTRAST
      out[p + 3] = 255
    }
  }
  return out
}
