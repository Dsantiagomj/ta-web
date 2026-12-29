// Genera en public/img/checklists el personaje de cada checklist en grande, para las ventanas del
// índice /checklists (docs/agents/design/checklists.md): el renderizador de DofusDB los dibuja a unos
// 600 px como mucho y en una pantalla retina se ven a más del doble, así que pasan por Real-ESRGAN.
// Se descargan una vez y nunca se enlazan. Para rehacer uno publicado se le cambia el nombre
// (src/lib/site/public-image-headers.ts).
// Uso: node scripts/build-checklist-figures.ts <carpeta de realesrgan-ncnn-vulkan>
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

import { upscaleFigures } from './upscale-figure.ts'

const [upscaler] = process.argv.slice(2)
if (!upscaler)
  throw new Error('Uso: node scripts/build-checklist-figures.ts <carpeta de realesrgan>')

const OUT = path.resolve('public/img/checklists')
mkdirSync(OUT, { recursive: true })

/** El aspecto de cada uno en el juego, como lo escribe DofusDB. */
const LOOKS = {
  ganymed: '{4924|||70}',
  silvosse: '{7736|||130}',
  fallanster: '{1776|||100}',
  kontatras: '{2069|||150}',
  otomai: '{891|||84}',
  xelor: '{2965}',
}
/** Lo que mide en la ventana más alta, a una y a dos pantallas por píxel. */
const HEIGHTS = [620, 1240]

const names = Object.keys(LOOKS) as (keyof typeof LOOKS)[]
const frames = await Promise.all(
  names.map(async (name) => {
    const look = Buffer.from(LOOKS[name]).toString('hex')
    const url = `https://renderer.dofusdb.fr/look/${look}/full/1/1000_1000.png`
    const response = await fetch(url, { signal: AbortSignal.timeout(40_000) })
    if (!response.ok) throw new Error(`${name}: ${response.status}`)
    const cut = await sharp(Buffer.from(await response.arrayBuffer()))
      .trim()
      .png()
      .toBuffer()
    const { data, info } = await sharp(cut)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height }
  }),
)
const figures = await upscaleFigures(frames, upscaler)
await Promise.all(
  figures.flatMap((figure, i) =>
    HEIGHTS.map(async (height) => {
      const file = path.join(OUT, `${names[i]}-${height}.avif`)
      const { width, size } = await sharp(figure)
        .resize({ height })
        .avif({ quality: 56 })
        .toFile(file)
      console.log(path.basename(file), `${width}x${height}`, `${Math.round(size / 1024)} KB`)
    }),
  ),
)
