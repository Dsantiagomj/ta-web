// Genera el arte de las escenas de la portada en public/img/inicio, una vez y en AVIF
// (docs/agents/design/home.md). Todo viene del juego, descargado una vez y nunca enlazado:
// - paisaje-*: los fondos de zona de la web y dos sitios de DofusDB.
// - lugar-*: los mapas donde pasa cada escena de «Herramientas para jugar», sin la firma de DofusDB.
// - pnj-*: los personajes de la web y, los que no están en ella, los de renderer.dofusdb.fr.
// - clase-*: las clases de Dofus 3, animaciones que se exportaron a mano (DofusDB dibuja las de
//   Dofus 2). Salen la figura quieta, el bucle y el bucle para el móvil, estos dos en WebP.
// - mundo-*, zona-*, propio-* y mini-*: el mapamundi, cada zona de cerca y su miniatura.
// Lo que ya existe no se repite: para rehacer una imagen, se borra antes, y si la vieja ya se publicó
// se le cambia el nombre (src/lib/site/public-image-headers.ts).
// Uso: node scripts/build-home-scenes.ts <carpeta con las animaciones de las clases>
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp, { type OverlayOptions } from 'sharp'

import { OWN_MAPS, WORLD_VIEWS } from '../src/components/home/world/views.ts'

const classes = process.argv[2]
if (!classes) throw new Error('Falta la carpeta de las animaciones de las clases.')
const OUT = path.resolve('public/img/inicio')
mkdirSync(OUT, { recursive: true })

const MEDIA = 'https://media.torrentearcano.com'
const DOFUSDB = 'https://api.dofusdb.fr'
const TILE = 250

const at = (name: string) => path.join(OUT, name)
const missing = (name: string) => !existsSync(at(name))

async function download(url: string): Promise<Buffer | null> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null)
    if (response?.ok) return Buffer.from(await response.arrayBuffer())
    if (response?.status === 404) return null
    if (attempt > 2) throw new Error(`${response?.status ?? 'sin respuesta'}: ${url}`)
  }
}

async function required(url: string): Promise<Buffer> {
  const file = await download(url)
  if (!file) throw new Error(`No existe: ${url}`)
  return file
}

/** Una imagen a cada ancho, `name-<ancho>.avif`; ninguna más grande que su original. */
async function widths(source: Buffer, name: string, sizes: number[], quality = 46) {
  const { width: original = 0 } = await sharp(source).metadata()
  for (const width of sizes) {
    if (width > original) throw new Error(`${name} mide ${original}px: no llega a ${width}px.`)
    await sharp(source)
      .resize({ width })
      .avif({ quality })
      .toFile(at(`${name}-${width}.avif`))
  }
}

/** Los fondos de zona de la web (1600 × 771) que van detrás de cada sección. */
const LANDSCAPES = {
  submar: 241438725, // Incarnam, donde empieza Progresión
  silvestre: 203688196,
  frigost: 108791296,
  otomai: 20973058,
  xelorium: 145229319,
  feria: 139724293, // la Feria del Trool
  anutropia: 131597312, // la zona del Rey Nidas
  pandala: 205522437,
  'isla-otomai': 78644736,
  torre: 206308867,
}

/** Los dos sitios que la web no tiene como fondo: el mapa de DofusDB con el mismo recorte. */
const MAP_LANDSCAPES = { astrub: 191104000, kerubim: 191102980 }

/** Los personajes que ya están en la web: [archivo, alto]. */
const WEB_NPCS = {
  ganymed: 'pnj-7581-right-53ec80afc811-480x492',
  fallanster: 'pnj-4325-right-6b9d6bebc27b-434x720',
}

/** Las capturas y los objetos de «El receptáculo de los Dofus», la guía de muestra. */
const CAPTURES = {
  'guia-receptaculo': 'Captura de pantalla 2025-09-22 062258-800x564',
  'guia-taberna': 'Captura de pantalla 2025-09-22 063940-800x468',
}
const ITEMS = [164661, 164662, 164663, 164659, 164660]

/** [mapa, x, y, ancho, alto]: el trozo que se ve, en partes del mapa. */
const PLACES: Record<string, [number, number, number, number, number]> = {
  'entrada-guino': [55836672, 0, 0, 1, 0.92], // la excavación del Morsagüino Real
  morsaguino: [56102912, 0, 0, 0.76, 0.92], // Caverna del Morsagüino Real
  feria: [139725314, 0.05, 0, 0.85, 0.92], // Feria del Trool
  otomai: [78643201, 0.08, 0, 0.88, 0.92], // el pueblo de la isla de Otomai
  tienda: [103547392, 0.24, 0.05, 0.54, 0.7], // Tienda de Kerubim
  // «El receptáculo de los Dofus», paso a paso
  'paso-1': [191104000, 0.1, 0, 0.86, 0.92],
  'paso-2': [189399809, 0, 0, 0.86, 0.92],
  'paso-3': [207623168, 0.18, 0, 0.63, 0.76],
  'paso-4': [207619072, 0.22, 0.02, 0.57, 0.74],
  'paso-5': [207623170, 0.19, 0, 0.62, 0.74],
  'paso-6': [209190912, 0.02, 0, 0.86, 0.92],
  'paso-7': [209192193, 0, 0, 0.88, 0.92],
  'paso-8': [207619080, 0.08, 0, 0.78, 0.92],
  nidas: [129500160, 0, 0.0619, 0.89, 0.8763], // la sala del Rey Nidas
}

/** Los que no están en la web: [look, dirección]. 1 mira a la derecha y 3 a la izquierda. */
const LOOKS: Record<string, [string, number]> = {
  silvosse: ['{7736|||130}', 1],
  kontatras: ['{2069|||150}', 1],
  otomai: ['{891|||84}', 1],
  xelor: ['{2965}', 1],
  trool: ['{377}', 1],
  nidas: ['{2723}', 1],
  chonayu: ['{5802}', 1],
  kerubim: ['{2017}', 1],
  chamanguino: ['{1166|||100}', 1],
  morsaguino: ['{1169|||100}', 3],
  crunchidor: ['{5200}', 1],
  gurlo: ['{708|||120}', 1],
  tsumani: ['{5936}', 3],
  'fallanster-izquierda': ['{1776|||100}', 3],
  pandarin: ['{5789}', 3],
  surivitna: ['{5785|||110}', 3],
  'chonayu-izquierda': ['{5802}', 3],
  fuego: ['{5680|||70}', 3],
}

/**
 * [primer fotograma, cuántos hasta cerrar el bucle, el centro del cuerpo, si se gira]. El recorte
 * deja el cuerpo en medio aunque la mascota ocupe un lado. El hipermago es Torrente-Arcano, que se
 * exportó mirando a la izquierda; en las escenas todos miran a la derecha.
 */
const CLASSES: Record<string, [number, number, number, 'girada'?]> = {
  'torrente-arcano': [9, 74, 112, 'girada'],
  sram: [4, 48, 216],
  xelor: [0, 58, 180],
  hipermaga: [15, 60, 166],
}

/** El trozo [x, y, w, h] del mundo a esa escala, pegando solo las teselas que toca. */
async function worldCrop(world: number, scale: number, worldWidth: number, crop: number[]) {
  const columns = Math.ceil((worldWidth * scale) / TILE)
  const [left, top, width, height] = crop.map((value) => Math.round(value * scale))
  const [c0, r0] = [Math.floor(left / TILE), Math.floor(top / TILE)]
  const [c1, r1] = [Math.floor((left + width - 1) / TILE), Math.floor((top + height - 1) / TILE)]
  const queue: [number, number][] = []
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) if (c >= 0 && r >= 0 && c < columns) queue.push([c, r])
  const pieces: OverlayOptions[] = []
  const worker = async () => {
    for (let tile = queue.shift(); tile; tile = queue.shift()) {
      const [c, r] = tile
      const input = await download(
        `${DOFUSDB}/img/worlds/${world}/${scale}/${r * columns + c + 1}.jpg`,
      )
      if (input) pieces.push({ input, left: (c - c0) * TILE, top: (r - r0) * TILE })
    }
  }
  await Promise.all(Array.from({ length: 10 }, worker))
  const canvas = await sharp({
    create: {
      width: (c1 - c0 + 1) * TILE,
      height: (r1 - r0 + 1) * TILE,
      channels: 3,
      background: '#7fa48c',
    },
  })
    .composite(pieces)
    .png()
    .toBuffer()
  return sharp(canvas)
    .extract({ left: left - c0 * TILE, top: top - r0 * TILE, width, height })
    .png()
    .toBuffer()
}

/** Cada zona de cerca, con los bordes difuminados para que se funda con el mapamundi. */
async function zoneView(anchor: string, [x, y, view]: readonly [number, number, number]) {
  if (!missing(`zona-${anchor}.avif`)) return
  const [w, h] = [Math.round(view * 1.12), Math.round(view * 0.72)]
  const crop = await worldCrop(1, view > 2600 ? 0.6 : 0.8, 10_000, [x - w / 2, y - h / 2, w, h])
  const [width, edge] = [1760, 70]
  const height = Math.round((width * h) / w)
  const inner = { width: width - edge * 2, height: height - edge * 2, channels: 4 as const }
  const mask = await sharp({ create: { width, height, channels: 4, background: '#0000' } })
    .composite([{ input: { create: { ...inner, background: '#fff' } }, left: edge, top: edge }])
    .png()
    .toBuffer()
  const soft = await sharp(mask).blur(26).png().toBuffer()
  await sharp(crop)
    .resize(width, height)
    .composite([{ input: soft, blend: 'dest-in' }])
    .avif({ quality: 46 })
    .toFile(at(`zona-${anchor}.avif`))
}

/** La figura quieta de una clase y sus dos bucles, con el mismo recorte en cada fotograma. */
async function classFigure(name: string, [first, count, center, turned]: (typeof CLASSES)[string]) {
  if (!missing(`clase-${name}-viva.webp`)) return
  const source = sharp(path.join(classes, `${name}.webp`), { animated: true }).ensureAlpha()
  const { data, info } = await source.raw().toBuffer({ resolveWithObject: true })
  const { width } = info
  const pageHeight = info.pageHeight!
  const size = width * pageHeight * 4
  const frames = Array.from({ length: count / 2 }, (_, i) => {
    const start = (first + i * 2) * size
    return data.subarray(start, start + size)
  })
  // Sin la sombra del suelo: separa la figura de su nombre y salta con ella.
  for (const frame of frames)
    for (let i = 0; i < frame.length; i += 4)
      if (frame[i + 3] <= 100 && frame[i] + frame[i + 1] + frame[i + 2] < 90) frame[i + 3] = 0
  let [x0, y0, x1, y1] = [width, pageHeight, 0, 0]
  for (const frame of frames)
    for (let i = 3; i < frame.length; i += 4) {
      if (frame[i] <= 200) continue
      const [x, y] = [(i >> 2) % width, Math.floor((i >> 2) / width)]
      ;[x0, x1] = [Math.min(x0, x), Math.max(x1, x)]
      ;[y0, y1] = [Math.min(y0, y), Math.max(y1, y)]
    }
  const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
  const half = Math.max(center - x0, x1 - center)
  const margin = {
    left: half - (center - x0),
    right: half - (x1 - center),
    background: '#0000',
  }
  const tall = Math.min(480, box.height)
  const wide = Math.round(((half * 2 + 1) * tall) / box.height)
  const raw = { width, height: pageHeight, channels: 4 as const }
  const shots = await Promise.all(
    frames.map(async (frame) => {
      const cut = sharp(frame, { raw }).extract(box).extend(margin)
      return sharp(await cut.png().toBuffer())
        .resize(wide, tall, { fit: 'fill' })
        .flop(!!turned)
        .ensureAlpha()
        .raw()
        .toBuffer()
    }),
  )
  await sharp(shots[0], { raw: { width: wide, height: tall, channels: 4 } })
    .avif({ quality: 60 })
    .toFile(at(`clase-${name}.avif`))
  await sharp(Buffer.concat(shots), {
    raw: { width: wide, height: tall * shots.length, channels: 4, pageHeight: tall },
  })
    .webp({ quality: 58, alphaQuality: 70, effort: 6, delay: shots.map(() => 66), loop: 0 })
    .toFile(at(`clase-${name}-viva.webp`))
  await sharp(at(`clase-${name}-viva.webp`), { animated: true })
    .resize({ height: 288 })
    .webp({ quality: 50, alphaQuality: 60, effort: 6 })
    .toFile(at(`clase-${name}-viva-chica.webp`))
}

await Promise.all([
  ...Object.entries(LANDSCAPES).map(async ([name, id]) => {
    if (!missing(`paisaje-${name}-1600.avif`)) return
    const file = await required(`${MEDIA}/fondo-zona-${id}-1600x771.webp`)
    await widths(file, `paisaje-${name}`, [800, 1600])
  }),
  ...Object.entries(MAP_LANDSCAPES).map(async ([name, id]) => {
    if (!missing(`paisaje-${name}-1600.avif`)) return
    const map = await required(`${DOFUSDB}/img/maps/1/${id}.jpg`)
    const crop = { left: 0, top: 0, width: 1888, height: 910 }
    await widths(await sharp(map).extract(crop).png().toBuffer(), `paisaje-${name}`, [800, 1600])
  }),
  ...Object.entries(WEB_NPCS).map(async ([name, file]) => {
    if (!missing(`pnj-${name}.avif`)) return
    await sharp(await required(`${MEDIA}/${file}.webp`))
      .avif({ quality: 60 })
      .toFile(at(`pnj-${name}.avif`))
  }),
  ...Object.entries(CAPTURES).map(async ([name, file]) => {
    if (!missing(`${name}-800.avif`)) return
    await widths(await required(`${MEDIA}/${encodeURIComponent(file)}.webp`), name, [480, 800], 50)
  }),
  ...ITEMS.map(async (id) => {
    if (!missing(`item-${id}-64.avif`)) return
    await widths(await required(`${MEDIA}/item-${id}-128x128.webp`), `item-${id}`, [64], 60)
  }),
  // La zanahowia de «Juega con Premium» no está en la web: su icono, del juego.
  (async () => {
    if (!missing('item-361-64.avif')) return
    await widths(await required(`${DOFUSDB}/img/items/68031.png`), 'item-361', [64], 60)
  })(),
  ...Object.entries(PLACES).map(async ([name, [id, x, y, w, h]]) => {
    const sizes = name === 'nidas' ? [900, 1600] : [800, 1400]
    if (!missing(`lugar-${name}-${sizes[1]}.avif`)) return
    const map = await required(`${DOFUSDB}/img/maps/1/${id}.jpg`)
    const { width = 0, height = 0 } = await sharp(map).metadata()
    const crop = await sharp(map)
      .extract({
        left: Math.round(x * width),
        top: Math.round(y * height),
        width: Math.round(w * width),
        height: Math.round(h * height),
      })
      .png()
      .toBuffer()
    // Un trozo pequeño se agranda aquí, no en cada navegador.
    const { width: cropped = 0 } = await sharp(crop).metadata()
    const wide =
      cropped < sizes[1] ? await sharp(crop).resize({ width: sizes[1] }).toBuffer() : crop
    await widths(wide, `lugar-${name}`, sizes)
  }),
  ...Object.entries(LOOKS).map(async ([name, [look, direction]]) => {
    if (!missing(`pnj-${name}.avif`)) return
    const hex = Buffer.from(look).toString('hex')
    const file = await required(
      `https://renderer.dofusdb.fr/look/${hex}/full/${direction}/600_600.png`,
    )
    await sharp(await sharp(file).trim().png().toBuffer())
      .resize({ height: 680, withoutEnlargement: true })
      .avif({ quality: 60 })
      .toFile(at(`pnj-${name}.avif`))
  }),
  ...Object.entries(CLASSES).map(([name, loop]) => classFigure(name, loop)),
  (async () => {
    if (!missing('mundo-2400.avif')) return
    await widths(await worldCrop(1, 0.4, 10_000, [0, 0, 10_000, 9664]), 'mundo', [1200, 2400])
  })(),
  ...Object.entries(WORLD_VIEWS).map(([anchor, view]) => zoneView(anchor, view)),
  ...Object.entries(OWN_MAPS).map(async ([anchor, { world, width, height, scale }]) => {
    if (!missing(`propio-${anchor}-1600.avif`)) return
    await widths(
      await worldCrop(world, scale, width, [0, 0, width, height]),
      `propio-${anchor}`,
      [900, 1600],
    )
  }),
])

// La miniatura de cada zona para el selector: el centro de su mapa.
await Promise.all(
  [...Object.keys(WORLD_VIEWS), ...Object.keys(OWN_MAPS)].map(async (anchor) => {
    if (!missing(`mini-${anchor}.avif`)) return
    const file = at(anchor in WORLD_VIEWS ? `zona-${anchor}.avif` : `propio-${anchor}-1600.avif`)
    const { width = 0, height = 0 } = await sharp(file).metadata()
    const w = Math.round(width * (anchor === 'selocalipsis' ? 1 : 0.5))
    const h = Math.round(w * 0.62)
    await sharp(file)
      .extract({
        left: Math.round((width - w) / 2),
        top: Math.round((height - h) / 2),
        width: w,
        height: h,
      })
      .resize(280, 174)
      .avif({ quality: 50 })
      .toFile(at(`mini-${anchor}.avif`))
  }),
)
console.log('Arte de las escenas de la portada listo en public/img/inicio.')
