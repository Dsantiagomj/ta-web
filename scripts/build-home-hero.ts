// Genera el arte del hero de la portada en public/img/inicio (docs/agents/design/home.md, Hero):
// - templo-*: el mapa del Templo Celeste en DofusDB, sin su firma.
// - carta-*: el sitio de cada carta, recortado del arte de las secciones (build-home-scenes.ts)
//   o, el de los intercambios, del fondo de su zona en la web.
// - simbolo-hipermago: el emblema de la clase, blanco y entero, para usarlo de máscara.
// - clase-hipermago-respira*: el bucle de la clase, que da dos vueltas (4,9 s) y se para.
// Uso: node scripts/build-home-hero.ts
import path from 'node:path'
import sharp from 'sharp'

const OUT = path.resolve('public/img/inicio')
const at = (name: string) => path.join(OUT, name)

async function download(url: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${response.status}: ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

const temple = await sharp(await download('https://api.dofusdb.fr/img/maps/1/241443329.jpg'))
  .extract({ left: 0, top: 0, width: 1710, height: 912 })
  .png()
  .toBuffer()
for (const width of [900, 1710])
  await sharp(temple)
    .resize({ width })
    .avif({ quality: width > 1000 ? 50 : 46 })
    .toFile(at(`templo-${width}.avif`))

// La del móvil (hasta 30rem): el mismo encuadre, pero a los lados, que no asoman (deal.css,
// .deal__map: del 30,2 % al 83,8 %), un liso que no pesa.
const phone = await sharp(temple).resize({ width: 900 }).png().toBuffer()
const [left, right] = [Math.floor(900 * 0.302), Math.ceil(900 * 0.838)]
await sharp({ create: { width: 900, height: 480, channels: 3, background: '#4c7f8c' } })
  .composite([
    {
      input: await sharp(phone)
        .extract({ left, top: 0, width: right - left, height: 480 })
        .toBuffer(),
      left,
      top: 0,
    },
  ])
  .avif({ quality: 42 })
  .toFile(at('templo-movil.avif'))

// El emblema del juego se desvanece hacia abajo: cada fila sube a su opacidad más alta.
const { data, info } = await sharp(
  await download('https://api.dofusdb.fr/img/breeds/logo_transparent_17.png'),
)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
for (let y = 0; y < info.height; y++) {
  const row = Array.from({ length: info.width }, (_, x) => (y * info.width + x) * 4)
  const top = Math.max(1, ...row.map((pixel) => data[pixel + 3]))
  for (const pixel of row) {
    data[pixel + 3] = top < 6 ? 0 : Math.min(255, (data[pixel + 3] * 255) / top)
    data.fill(255, pixel, pixel + 3)
  }
}
await sharp(data, { raw: info }).webp({ quality: 80 }).toFile(at('simbolo-hipermago.webp'))

const TRADES = 'https://media.torrentearcano.com/fondo-zona-144442368-1600x771.webp'

/** Cada carta: su original, el centro del recorte a lo ancho y a lo alto (0 a 1) y cuánto alto coge. */
const CARDS: Record<string, [string | Buffer, number, number?, number?]> = {
  lineup: [at('paisaje-pandala-1600.avif'), 0.5],
  planner: [at('lugar-morsaguino-1400.avif'), 0.42],
  games: [at('lugar-feria-1400.avif'), 0.78],
  board: [at('lugar-nidas-1600.avif'), 0.32],
  overlay: [at('lugar-paso-2-1400.avif'), 0.3],
  trades: [await download(TRADES), 0.72],
  import: [at('lugar-tienda-1400.avif'), 0.5],
  world: [at('mundo-2400.avif'), 0.6, 0.45, 0.5],
}
const RATIO = 0.72
for (const [key, [source, x, y = 0.5, share = 1]] of Object.entries(CARDS)) {
  const full = await sharp(source).metadata()
  const height = Math.round(full.height * share)
  const width = Math.round(height * RATIO)
  const left = Math.min(Math.max(full.width * x - width / 2, 0), full.width - width)
  await sharp(source)
    .extract({
      left: Math.round(left),
      top: Math.round((full.height - height) * y),
      width,
      height,
    })
    .resize(380, 528)
    .avif({ quality: 48 })
    .toFile(at(`carta-${key}.avif`))
}

for (const size of ['', '-chica'])
  await sharp(at(`clase-hipermago-viva${size}.webp`), { animated: true })
    .webp({ loop: 2, quality: 80 })
    .toFile(at(`clase-hipermago-respira${size}.webp`))
