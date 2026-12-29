// Genera en public/img/game/cuerpos la figura de cada clase y sexo, para la escena de la cuenta
// (docs/agents/design/accounts.md): el modelo de Dofus 3 con su aspecto de fábrica, que se exporta a
// mano como `<clase>-<hombre|mujer>.webp` y nunca se enlaza. Se llaman como las cabezas
// (src/lib/members/breeds.ts). El renderizador de DofusDB no sirve: dibuja los cuerpos de Dofus 2.
// Uso: node scripts/build-class-figures.ts <carpeta de los .webp> <carpeta de realesrgan-ncnn-vulkan>
import { mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

import { BREEDS } from '../src/lib/members/breeds.ts'
import { upscaleFigures } from './upscale-figure.ts'

const [source, upscaler] = process.argv.slice(2)
if (!source || !upscaler)
  throw new Error(
    'Uso: node scripts/build-class-figures.ts <carpeta de webp> <carpeta de realesrgan>',
  )

const OUT = path.resolve('public/img/game/cuerpos')
mkdirSync(OUT, { recursive: true })

/** El doble de los 352px (20rem) que mide en un computador (account.css). */
const TALL = 704

const known = BREEDS.flatMap(({ slug }) => [`${slug}-hombre`, `${slug}-mujer`])
const names = readdirSync(source)
  .filter((file) => file.endsWith('.webp'))
  .map((file) => path.basename(file, '.webp'))
const strange = names.filter((name) => !known.includes(name))
if (strange.length) throw new Error(`No son una clase y un sexo: ${strange.join(', ')}`)

// Basta el primer fotograma: en la escena la figura está quieta.
const frames = await Promise.all(
  names.map(async (name) => {
    const { data, info } = await sharp(path.join(source, `${name}.webp`))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height }
  }),
)
const figures = await upscaleFigures(frames, upscaler)
await Promise.all(
  figures.map(async (figure, i) => {
    const cut = await sharp(figure).trim().png().toBuffer()
    await sharp(cut)
      .resize({ height: TALL })
      .avif({ quality: 60 })
      .toFile(path.join(OUT, `${names[i]}.avif`))
  }),
)
const missing = known.filter((name) => !names.includes(name))
console.log(`${names.length} figuras. Faltan: ${missing.join(', ') || 'ninguna'}`)
