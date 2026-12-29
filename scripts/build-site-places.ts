// Genera en public/img/inicio el arte de la cabecera y el pie que la portada no tiene
// (docs/agents/design/shell.md, Header y Footer), del juego:
// - zaap-*: la plaza del zaap de Astrub en DofusDB, sin su firma.
// - carta-dofus y carta-almanax: el sitio de sus dos cartas del pie, recortado del Templo Celeste
//   (build-home-hero.ts, que va antes) y del santuario del Almanax.
// - paisaje-santuario-*: ese mismo santuario, copiado: el paisaje que abre su carta.
// Uso: node scripts/build-site-places.ts
import { copyFile } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Region } from 'sharp'

const at = (name: string) => path.resolve('public/img/inicio', name)

const response = await fetch('https://api.dofusdb.fr/img/maps/1/191105026.jpg', {
  signal: AbortSignal.timeout(30_000),
})
if (!response.ok) throw new Error(`${response.status}: el mapa del zaap`)
const zaap = await sharp(Buffer.from(await response.arrayBuffer()))
  .extract({ left: 0, top: 0, width: 1910, height: 905 })
  .png()
  .toBuffer()
for (const width of [1000, 1910])
  await sharp(zaap)
    .resize({ width })
    .avif({ quality: 48 })
    .toFile(at(`zaap-${width}.avif`))

const crop = (source: string, area: Region, card: string) =>
  sharp(source)
    .extract(area)
    .resize(380, 528)
    .avif({ quality: 50 })
    .toFile(at(`carta-${card}.avif`))

await crop(at('templo-1710.avif'), { left: 700, top: 190, width: 420, height: 584 }, 'dofus')
const shrine = path.resolve('src/components/almanax/art/santuario-1600.avif')
for (const size of [800, 1600])
  await copyFile(shrine.replace('1600', `${size}`), at(`paisaje-santuario-${size}.avif`))
const { width, height } = await sharp(shrine).metadata()
const cut = Math.round(height * 0.78)
await crop(
  shrine,
  {
    left: Math.round(width * 0.45),
    top: Math.round(height * 0.1),
    width: Math.round(cut * 0.72),
    height: cut,
  },
  'almanax',
)
