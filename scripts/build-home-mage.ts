// Genera el hipermago del hero de la portada en public/img/inicio (docs/agents/design/home.md, Hero):
// - hipermago.avif: la figura quieta, al doble de lo que mide en un computador.
// - hipermago-respira{,-chica}.webp: su bucle, que da dos vueltas (4,9 s) y se para.
// El juego solo lo da a 414 px de alto, que en una pantalla retina se ve borroso: cada fotograma se
// agranda cuatro veces con Real-ESRGAN (https://github.com/xinntao/Real-ESRGAN/releases, v0.2.5.0,
// realesrgan-ncnn-vulkan) y se reduce al tamaño de cada archivo.
// Uso: node scripts/build-home-mage.ts <hipermago.webp> <carpeta de realesrgan-ncnn-vulkan>
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

const [animation, upscaler] = process.argv.slice(2)
if (!animation || !upscaler)
  throw new Error('Uso: node scripts/build-home-mage.ts <hipermago.webp> <carpeta de realesrgan>')

const at = (name: string) => path.resolve('public/img/inicio', name)

const ZOOM = 4
/** El primer fotograma del bucle y cuántos lo cierran, a uno de cada dos (33 → 66 ms). */
const [FIRST, COUNT] = [9, 37]
/** La figura dentro del original, con el cuerpo en medio (el recorte de build-home-scenes.ts). */
const BOX = { left: 31, top: 1, width: 119, height: 414 }

const { data, info } = await sharp(animation, { animated: true })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
const width = info.width
const height = info.pageHeight!
const pixels = width * height
const NEAR = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]))

/** La opacidad de un fotograma, sin la sombra del suelo. */
function alphaOf(frame: Buffer): Buffer {
  const alpha = Buffer.alloc(pixels)
  for (let i = 0; i < pixels; i++) {
    const [r, g, b, a] = frame.subarray(i * 4, i * 4 + 4)
    alpha[i] = a <= 100 && r + g + b < 90 ? 0 : a
  }
  return alpha
}

/** El color sin el filo oscuro del original, extendido hacia fuera para que el borde salga limpio. */
function bleed(frame: Buffer, alpha: Buffer): Buffer {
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
  for (let i = 0; i < pixels; i++) if (known[i]) frame.copy(color, i * 3, i * 4, i * 4 + 3)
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

/** La silueta a cuatro veces su tamaño, con el borde suave en vez de a escalones. */
async function outline(alpha: Buffer): Promise<Buffer> {
  const big = await sharp(alpha, { raw: { width, height, channels: 1 } })
    .resize(width * ZOOM, height * ZOOM, { kernel: 'cubic' })
    .png()
    .toBuffer()
  const soft = await sharp(big).blur(4.2).extractChannel(0).raw().toBuffer()
  return soft.map((value) => Math.max(0, Math.min(255, ((value - 118) * 255) / 70))) as Buffer
}

const work = await mkdtemp(path.join(tmpdir(), 'hipermago-'))
const [small, big] = [path.join(work, 'original'), path.join(work, 'grande')]
await Promise.all([mkdir(small), mkdir(big)])
const names = Array.from({ length: COUNT }, (_, i) => `${String(i).padStart(2, '0')}.png`)

const outlines = await Promise.all(
  names.map(async (name, i) => {
    const start = (FIRST + i * 2) * pixels * 4
    const frame = data.subarray(start, start + pixels * 4)
    const alpha = alphaOf(frame)
    await sharp(bleed(frame, alpha), { raw: { width, height, channels: 3 } }).toFile(
      path.join(small, name),
    )
    return outline(alpha)
  }),
)
execFileSync(
  path.resolve(upscaler, 'realesrgan-ncnn-vulkan'),
  ['-i', small, '-o', big, '-n', 'realesr-animevideov3', '-s', String(ZOOM)],
  { cwd: upscaler, stdio: 'ignore' },
)
const figures = await Promise.all(
  names.map(async (name, i) => {
    const color = await sharp(path.join(big, name)).removeAlpha().raw().toBuffer()
    const whole = Buffer.alloc(outlines[i].length * 4)
    for (let p = 0; p < outlines[i].length; p++) {
      color.copy(whole, p * 4, p * 3, p * 3 + 3)
      whole[p * 4 + 3] = outlines[i][p]
    }
    return sharp(whole, { raw: { width: width * ZOOM, height: height * ZOOM, channels: 4 } })
      .extract({
        left: BOX.left * ZOOM,
        top: BOX.top * ZOOM,
        width: BOX.width * ZOOM,
        height: BOX.height * ZOOM,
      })
      .png()
      .toBuffer()
  }),
)
await rm(work, { recursive: true })

/** El doble de los 31rem que mide en un computador (deal.css, --tall) y, para el móvil, la mitad. */
const TALL = 992
await sharp(figures[0]).resize({ height: TALL }).avif({ quality: 60 }).toFile(at('hipermago.avif'))
for (const [name, tall, quality] of [
  ['hipermago-respira', TALL, 30],
  ['hipermago-respira-chica', 480, 40],
] as const) {
  const wide = Math.round((BOX.width * tall) / BOX.height)
  const shots = await Promise.all(
    figures.map((figure) => sharp(figure).resize(wide, tall, { fit: 'fill' }).raw().toBuffer()),
  )
  await sharp(Buffer.concat(shots), {
    raw: { width: wide, height: tall * COUNT, channels: 4, pageHeight: tall },
  })
    .webp({ quality, alphaQuality: 40, effort: 6, delay: shots.map(() => 66), loop: 2 })
    .toFile(at(`${name}.webp`))
}
