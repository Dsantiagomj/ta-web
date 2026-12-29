// Genera el hipermago del hero de la portada, Torrente-Arcano, el personaje de Torre, en
// public/img/inicio (docs/agents/design/home.md, Hero):
// - torrente-arcano.avif: la figura quieta, al doble de lo que mide en un computador.
// - torrente-arcano-respira{,-chica}.webp: su bucle, que da dos vueltas (4,9 s) y se para.
// Su animación sale de skin.souff.fr a 414 px de alto, que en una pantalla retina se ve borroso: cada
// fotograma se agranda cuatro veces (upscale-figure.ts) y se reduce al tamaño de cada archivo.
// Uso: node scripts/build-home-mage.ts <torrente-arcano.webp> <carpeta de realesrgan-ncnn-vulkan>
import path from 'node:path'
import sharp from 'sharp'

import { upscaleFigures, ZOOM } from './upscale-figure.ts'

const [animation, upscaler] = process.argv.slice(2)
if (!animation || !upscaler)
  throw new Error(
    'Uso: node scripts/build-home-mage.ts <torrente-arcano.webp> <carpeta de realesrgan>',
  )

const at = (name: string) => path.resolve('public/img/inicio', name)

/** El primer fotograma del bucle y cuántos lo cierran, a uno de cada dos (33 → 66 ms). */
const [FIRST, COUNT] = [9, 37]
/** La figura dentro del original, con el cuerpo en medio (el recorte de build-home-scenes.ts). */
const BOX = { left: 45, top: 1, width: 135, height: 414 }

const { data, info } = await sharp(animation, { animated: true })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
const width = info.width
const height = info.pageHeight!
const size = width * height * 4
const frames = Array.from({ length: COUNT }, (_, i) => {
  const start = (FIRST + i * 2) * size
  return { data: data.subarray(start, start + size), width, height }
})
const figures = await Promise.all(
  (await upscaleFigures(frames, upscaler)).map((figure) =>
    sharp(figure)
      .extract({
        left: BOX.left * ZOOM,
        top: BOX.top * ZOOM,
        width: BOX.width * ZOOM,
        height: BOX.height * ZOOM,
      })
      .png()
      .toBuffer(),
  ),
)

/** El doble de los 31rem que mide en un computador (deal.css, --tall) y, para el móvil, la mitad. */
const TALL = 992
await sharp(figures[0])
  .resize({ height: TALL })
  .avif({ quality: 60 })
  .toFile(at('torrente-arcano.avif'))
for (const [name, tall, quality] of [
  ['torrente-arcano-respira', TALL, 30],
  ['torrente-arcano-respira-chica', 480, 40],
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
