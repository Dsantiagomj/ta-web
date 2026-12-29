// Prepara los mapas del mundo de la ruta de la misión (DESIGN.md, Quest route), una vez y a mano:
// cada mundo de src/lib/guides/worlds.ts, partido en teselas por nivel. Salen de DofusDB, así que
// la web no pide nada fuera.
//
// Quedan en tmp/mundos/, con el nombre que les da tileFile. Un mundo ya hecho no se vuelve a bajar:
// para rehacerlo, borra su carpeta. Con --upload se suben al bucket de R2 de las variables S3_*,
// bajo mundos/, y no se vuelven a subir las que ya están.
//
// Uso: pnpm worlds:tiles [--upload] [id…]
import { mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'

import sharp, { type OverlayOptions } from 'sharp'

import { tileLevels, tilesIn, WORLD_IDS, worldById, type World } from '../src/lib/guides/worlds'
import { each, exists, original, uploadFolder } from './dofusdb-art'

const OUT = path.resolve('tmp/mundos')
/** Lo que mide una tesela de DofusDB; las numera de izquierda a derecha, desde 1. */
const SOURCE_TILE = 250

/** El mundo entero a la escala de su nivel más nítido. */
async function drawing(world: World, scale: number) {
  const width = Math.round(world.width * scale)
  const height = Math.round(world.height * scale)
  const columns = Math.ceil(width / SOURCE_TILE)
  const rows = Math.ceil(height / SOURCE_TILE)
  const pieces: OverlayOptions[] = []
  await each(
    Array.from({ length: columns * rows }, (_, index) => index),
    async (index) => {
      const input = await original(`img/worlds/${world.id}/${scale}/${index + 1}.jpg`)
      if (!input) throw new Error(`Al mundo ${world.id} le falta la tesela ${index + 1}`)
      const row = Math.floor(index / columns)
      pieces.push({ input, left: (index % columns) * SOURCE_TILE, top: row * SOURCE_TILE })
    },
  )
  const canvas = { width: columns * SOURCE_TILE, height: rows * SOURCE_TILE }
  const whole = await sharp({ create: { ...canvas, channels: 3, background: '#000' } })
    .composite(pieces)
    .removeAlpha()
    .raw()
    .toBuffer()
  return sharp(whole, { raw: { ...canvas, channels: 3 }, limitInputPixels: false })
    .extract({ left: 0, top: 0, width, height })
    .raw()
    .toBuffer({ resolveWithObject: true })
}

async function buildWorld(world: World) {
  const done = path.join(OUT, String(world.id))
  if (await exists(done)) return
  // Se hace aparte y se cambia de sitio al acabar: un mundo a medias no parece hecho.
  const temporary = path.resolve('tmp', `mundos-${world.id}`)
  await rm(temporary, { recursive: true, force: true })
  const levels = tileLevels(world)
  const { data, info } = await drawing(world, levels[0]!)
  for (const [level, scale] of levels.entries()) {
    const width = Math.round(world.width * scale)
    const height = Math.round(world.height * scale)
    const image = await sharp(data, { raw: info, limitInputPixels: false })
      .resize({ width, height, fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true })
    const tiles = tilesIn(world, level, { x: 0, y: 0, width: world.width, height: world.height })
    await mkdir(path.join(temporary, String(world.id), String(level)), { recursive: true })
    await each(tiles, async (tile) => {
      const left = Math.round(tile.x * scale)
      const top = Math.round(tile.y * scale)
      const piece = sharp(image.data, { raw: image.info, limitInputPixels: false }).extract({
        left,
        top,
        width: Math.min(Math.round(tile.width * scale), width - left),
        height: Math.min(Math.round(tile.height * scale), height - top),
      })
      const file = path.join(temporary, path.relative('mundos', tile.file))
      if (file.endsWith('.avif')) await piece.avif({ quality: 50 }).toFile(file)
      else await piece.webp({ quality: 72 }).toFile(file)
    })
  }
  await rename(path.join(temporary, String(world.id)), done)
  await rm(temporary, { recursive: true, force: true })
  console.log(`${world.name}: ${levels.length} niveles.`)
}

const asked = process.argv.map(Number).filter((id) => worldById(id))
await mkdir(OUT, { recursive: true })
for (const id of asked.length > 0 ? asked : WORLD_IDS) await buildWorld(worldById(id)!)
if (process.argv.includes('--upload')) await uploadFolder(OUT, 'mundos')
