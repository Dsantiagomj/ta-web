// Agranda figuras del juego recortadas, que solo salen a unos 400 px de alto, sin dejar el borde a
// escalones: el color pasa por Real-ESRGAN (https://github.com/xinntao/Real-ESRGAN/releases, v0.2.5.0,
// realesrgan-ncnn-vulkan) y la silueta se suaviza aparte. Lo usan build-home-mage.ts y
// build-class-figures.ts.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

export const ZOOM = 4

/** Un fotograma en RGBA. */
export interface Frame {
  data: Buffer
  width: number
  height: number
}

const NEAR = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]))

/** La opacidad de un fotograma, sin la sombra del suelo. */
function alphaOf({ data, width, height }: Frame): Buffer {
  const alpha = Buffer.alloc(width * height)
  for (let i = 0; i < alpha.length; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4)
    alpha[i] = a <= 100 && r + g + b < 90 ? 0 : a
  }
  return alpha
}

/**
 * La opacidad de una parte translúcida: por debajo es el borde difuminado, que cae a cero; por
 * encima, figura opaca. Las alas del aniripsa van por en medio.
 */
const VEIL = { min: 80, max: 230 }

/**
 * Separa la silueta de la transparencia propia de la figura, como la de las alas del aniripsa: un
 * píxel a medias rodeado de figura no es borde. `veil` es cuánto se ve de cada uno.
 */
function split(alpha: Buffer, { width, height }: Frame): { shape: Buffer; veil: Buffer } {
  const around = (i: number) => {
    const [x, y] = [i % width, Math.floor(i / width)]
    return NEAR.map(([dx, dy]) =>
      x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height ? -1 : i + dy * width + dx,
    )
  }
  const inside = Array.from(
    alpha,
    (a, i) =>
      a >= VEIL.min && a <= VEIL.max && around(i).every((n) => n >= 0 && alpha[n] >= VEIL.min),
  )
  const [shape, veil] = [Buffer.from(alpha), Buffer.alloc(alpha.length, 255)]
  for (let i = 0; i < alpha.length; i++) {
    const veiled = around(i).filter((n) => n >= 0 && inside[n])
    if (!veiled.length) continue
    veil[i] = inside[i] ? alpha[i] : Math.max(alpha[i], ...veiled.map((n) => alpha[n]))
    shape[i] = Math.min(255, (alpha[i] * 255) / veil[i])
  }
  return { shape, veil }
}

/** El color sin el filo oscuro del original, extendido hacia fuera para que el borde salga limpio. */
function bleed({ data, width, height }: Frame, alpha: Buffer): Buffer {
  const pixels = width * height
  const neighbours = (i: number) => {
    const [x, y] = [i % width, Math.floor(i / width)]
    return NEAR.map(([dx, dy]) => [x + dx, y + dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < width && ny < height)
      .map(([nx, ny]) => ny * width + nx)
  }
  const color = Buffer.alloc(pixels * 3, 128)
  const known = Array.from({ length: pixels }, (_, i) => {
    const around = neighbours(i).filter((n) => n % width === i % width || Math.abs(n - i) === 1)
    return around.length === 5 && around.every((n) => alpha[n] > 200)
  })
  for (let i = 0; i < pixels; i++) if (known[i]) data.copy(color, i * 3, i * 4, i * 4 + 3)
  for (let pass = 0; pass < 14; pass++) {
    const grown: [number, number[]][] = []
    for (let i = 0; i < pixels; i++) {
      if (known[i]) continue
      const from = neighbours(i).filter((n) => known[n])
      if (!from.length) continue
      const mean = (c: number) => from.reduce((sum, n) => sum + color[n * 3 + c], 0) / from.length
      grown.push([i, [mean(0), mean(1), mean(2)]])
    }
    for (const [i, rgb] of grown) {
      known[i] = true
      color.set(rgb, i * 3)
    }
  }
  return color
}

/** La opacidad a cuatro veces su tamaño, con el borde suave en vez de a escalones. */
async function outline(shape: Buffer, veil: Buffer, { width, height }: Frame): Promise<Buffer> {
  const [soft, seen] = await Promise.all(
    [shape, veil].map(async (mask) => {
      const big = await sharp(mask, { raw: { width, height, channels: 1 } })
        .resize(width * ZOOM, height * ZOOM, { kernel: 'cubic' })
        .png()
        .toBuffer()
      return sharp(big).blur(4.2).extractChannel(0).raw().toBuffer()
    }),
  )
  return soft.map(
    (value, i) => (Math.max(0, Math.min(255, ((value - 118) * 255) / 70)) * seen[i]) / 255,
  ) as Buffer
}

/** Cada fotograma a cuatro veces su tamaño, en PNG. `upscaler` es la carpeta de Real-ESRGAN. */
export async function upscaleFigures(frames: Frame[], upscaler: string): Promise<Buffer[]> {
  const work = await mkdtemp(path.join(tmpdir(), 'figuras-'))
  const [small, big] = [path.join(work, 'small'), path.join(work, 'big')]
  await Promise.all([mkdir(small), mkdir(big)])
  const names = frames.map((_, i) => `${String(i).padStart(2, '0')}.png`)

  const outlines = await Promise.all(
    frames.map(async (frame, i) => {
      const { width, height } = frame
      const { shape, veil } = split(alphaOf(frame), frame)
      await sharp(bleed(frame, shape), { raw: { width, height, channels: 3 } }).toFile(
        path.join(small, names[i]),
      )
      return outline(shape, veil, frame)
    }),
  )
  execFileSync(
    path.resolve(upscaler, 'realesrgan-ncnn-vulkan'),
    ['-i', small, '-o', big, '-n', 'realesr-animevideov3', '-s', String(ZOOM)],
    { cwd: upscaler, stdio: 'ignore' },
  )
  const figures = await Promise.all(
    frames.map(async ({ width, height }, i) => {
      const color = await sharp(path.join(big, names[i])).removeAlpha().raw().toBuffer()
      const whole = Buffer.alloc(outlines[i].length * 4)
      for (let p = 0; p < outlines[i].length; p++) {
        color.copy(whole, p * 4, p * 3, p * 3 + 3)
        whole[p * 4 + 3] = outlines[i][p]
      }
      return sharp(whole, { raw: { width: width * ZOOM, height: height * ZOOM, channels: 4 } })
        .png()
        .toBuffer()
    }),
  )
  await rm(work, { recursive: true })
  return figures
}
