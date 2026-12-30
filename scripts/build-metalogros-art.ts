// Genera en public/img/metalogros el arte de /metalogros que la web no tiene: el mapa y el portal de
// cada zona con mundo propio y los personajes de las dos zonas sin representante. Los mapas salen de las
// teselas de los mundos (scripts/build-world-tiles.ts); los personajes, de renderer.dofusdb.fr. Una
// vez y nunca enlazado; para rehacer una imagen, se borra antes y se le cambia el nombre si ya se
// publicó (src/lib/site/public-image-headers.ts). Uso: node scripts/build-metalogros-art.ts
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

import { ZONE_WORLDS } from '../src/lib/achievements/zone-places.ts'
import { tileLevels, tilesIn, worldById, type Box, type World } from '../src/lib/guides/worlds.ts'

const OUT = path.resolve('public/img/metalogros')
mkdirSync(OUT, { recursive: true })
const at = (name: string) => path.join(OUT, name)

async function download(url: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${response.status}: ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

/** Un rectángulo del dibujo de un mundo, armado con las teselas de un nivel. */
async function crop(world: World, level: number, box: Box) {
  const scale = tileLevels(world)[level]!
  const tiles = tilesIn(world, level, box)
  const [left, top] = [Math.min(...tiles.map(({ x }) => x)), Math.min(...tiles.map(({ y }) => y))]
  const pieces = await Promise.all(
    tiles.map(async (tile) => ({
      input: await sharp(await download(`https://media.torrentearcano.com/${tile.file}`))
        .png()
        .toBuffer(),
      left: Math.round((tile.x - left) * scale),
      top: Math.round((tile.y - top) * scale),
    })),
  )
  const canvas = await sharp({
    create: {
      width: Math.ceil(Math.max(...tiles.map(({ x, width }) => x + width - left)) * scale),
      height: Math.ceil(Math.max(...tiles.map(({ y, height }) => y + height - top)) * scale),
      channels: 3,
      background: '#7fa48c',
    },
  })
    .composite(pieces)
    .png()
    .toBuffer()
  return sharp(canvas).extract({
    left: Math.round((box.x - left) * scale),
    top: Math.round((box.y - top) * scale),
    width: Math.floor(box.width * scale),
    height: Math.floor(box.height * scale),
  })
}

/** El centro del mapa propio de la zona, en un cuadrado; el CSS lo hace redondo. */
async function portal(anchor: string, id: number) {
  const file = at(`portal-${anchor}.avif`)
  if (existsSync(file)) return
  const world = worldById(id)!
  const size = Math.round(Math.min(world.width, world.height) * 0.62)
  const box = {
    x: Math.round((world.width - size) / 2),
    y: Math.round((world.height - size) / 2),
    width: size,
    height: size,
  }
  await (await crop(world, 0, box)).resize(256, 256).avif({ quality: 50 }).toFile(file)
}

/** Un mundo entero, que llena el mapa al abrir su zona. */
async function ownWorld(id: number) {
  const file = at(`mundo-${id}.avif`)
  if (existsSync(file)) return
  const world = worldById(id)!
  const whole = { x: 0, y: 0, width: world.width, height: world.height }
  await (await crop(world, 0, whole)).resize({ width: 1400 }).avif({ quality: 45 }).toFile(file)
}

/** Próspera Nawidad y Valero Yizo, que dan misiones de la suya. */
const FIGURES = {
  'isla-de-nawidad':
    '{1|31,2052,452,182|5=#ffffff,2=#f3e0a4,4=#ffffff,1=#eac062,3=#ff0000,6=#773F29|43}',
  'en-busca-y-captura': '{2109|||90}',
}

async function figure(anchor: string, look: string) {
  const file = at(`figura-${anchor}.webp`)
  if (existsSync(file)) return
  const code = Buffer.from(look).toString('hex')
  const image = await download(`https://renderer.dofusdb.fr/look/${code}/full/1/1000_1000.png`)
  const cut = await sharp(image).trim().png().toBuffer()
  const { width, height } = await sharp(cut)
    .resize({ height: 720, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toFile(file)
  console.log(anchor, width, height)
}

for (const [anchor, [world]] of Object.entries(ZONE_WORLDS)) await portal(anchor, world!)
for (const id of Object.values(ZONE_WORLDS).flat()) await ownWorld(id)
for (const [anchor, look] of Object.entries(FIGURES)) await figure(anchor, look)
