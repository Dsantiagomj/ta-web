// Prepara los juegos (/juegos), una vez y a mano: la web no pide nada fuera mientras se juega. Los
// datos y los dibujos de monstruos y objetos salen de la última versión de dofusdude; las capturas
// de los mapas y el mapamundi, de DofusDB.
//
// - El catálogo: src/lib/games/map-pool.json y monster-pool.json. Los mapas se eligieron a ojo,
//   uno o dos por zona y que se reconozcan: el script respeta esa lista y solo pone al día su
//   posición y su zona. Para añadir uno basta su ID, `[id, 0, 0, "", ""]`. Los monstruos salen
//   solos: los dibujos con un único nombre, sin archimonstruos ni monstruos de misión.
// - Las imágenes: en tmp/juegos/, con el nombre que les da gameImage. Con --upload se suben al
//   bucket de R2 de las variables S3_*, bajo juegos/, y no se vuelven a subir las que ya están.
// - El arte de la entrada: en public/img/juegos/, que va con la web.
//
// Uso: pnpm games:images [--upload]
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import sharp, { type OverlayOptions } from 'sharp'

import { ARCHMONSTER_FLAG, BOSS_FLAG, QUEST_MONSTER_FLAG } from '../src/lib/dofusdude/monster-flags'
import { gameRows, gameTexts, type GameRow } from '../src/lib/dofusdude/game-rows'
import { createDofusdudeClient, type GameFile } from '../src/lib/dofusdude/release'
import { WORLD } from '../src/lib/games/geometry'
import { gameImage } from '../src/lib/games/images'
import { PIXEL_STEPS } from '../src/lib/games/rules'
import { readS3Settings, s3ClientConfig } from '../src/lib/media/storage'

const API = 'https://api.dofusdb.fr'
const OUT = path.resolve('tmp/juegos')
const POOL = path.resolve('src/lib/games')

type Monster = { gfxId: number; name: string; flags: number; subAreaIds: number[] }

/** Una imagen de DofusDB, con tres intentos; null si no existe. */
async function get(url: string, attempt = 1): Promise<Response | null> {
  const response = await fetch(`${API}/${url}`, { signal: AbortSignal.timeout(60_000) }).catch(
    () => null,
  )
  if (response?.ok) return response
  if (response?.status === 404) return null
  if (attempt === 3) throw new Error(`DofusDB no responde a ${url}: ${response?.status ?? 'red'}`)
  await new Promise((done) => setTimeout(done, 1500 * attempt))
  return get(url, attempt + 1)
}

/** `work` sobre cada elemento, de ocho en ocho. */
async function each<Item>(items: Item[], work: (item: Item) => Promise<void>) {
  const queue = [...items]
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item)
  }
  await Promise.all(Array.from({ length: 8 }, worker))
}

const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )

const original = async (url: string) => {
  const response = await get(url)
  return response && Buffer.from(await response.arrayBuffer())
}

/** Una fila por línea: el diff de un catálogo dice qué entró y qué salió. */
const writePool = (name: string, rows: unknown[][]) =>
  writeFile(
    path.join(POOL, name),
    `[\n${rows.map((row) => `  [${row.map((value) => JSON.stringify(value)).join(', ')}]`).join(',\n')}\n]\n`,
  )

const dofusdude = createDofusdudeClient({ log: console.log })
const version = await dofusdude.latestVersion()
const text = gameTexts(await dofusdude.file(version, 'es'))
const nameOf = (row: GameRow) => text(row.nameId)?.es?.trim() ?? ''
const table = async (name: GameFile, fields: string[]) =>
  gameRows(name, await dofusdude.file(version, name), ['id', 'nameId', ...fields])

const areas = new Map<number, string>()
for (const row of await table('areas', [])) areas.set(row.id, nameOf(row))
const subAreas = new Map<number, { name: string; area: string }>()
for (const row of await table('subareas', ['areaId'])) {
  subAreas.set(row.id, { name: nameOf(row), area: areas.get(row.areaId) ?? '' })
}

/** La captura de un mapa (1432 × 727) sin la franja de abajo, donde va la marca de DofusDB. */
async function capture(id: number) {
  const source = await original(`img/maps/0.75/${id}.jpg`)
  if (!source) throw new Error(`El mapa ${id} no tiene captura`)
  return sharp(source).extract({ left: 0, top: 0, width: 1432, height: 683 })
}

async function buildMaps() {
  const pool = JSON.parse(await readFile(path.join(POOL, 'map-pool.json'), 'utf8')) as [number][]
  const ids = [...new Set(pool.map(([id]) => id))].sort((a, b) => a - b)
  const rows: unknown[][] = []
  for (const map of await table('maps_information', ['posX', 'posY', 'subAreaId'])) {
    if (!ids.includes(map.id)) continue
    const subArea = subAreas.get(map.subAreaId)
    rows.push([map.id, map.posX, map.posY, subArea?.name, subArea?.area])
  }
  const known = new Set(rows.map(([id]) => id))
  const lost = ids.filter((id) => !known.has(id))
  if (lost.length > 0) throw new Error(`El juego ya no tiene estos mapas: ${lost.join(', ')}`)
  await writePool(
    'map-pool.json',
    rows.sort((a, b) => Number(a[0]) - Number(b[0])),
  )

  await each(ids, async (id) => {
    const file = path.join(OUT, gameImage('mapa', id))
    if (await exists(`${file}-1200.webp`)) return
    const source = await capture(id)
    for (const width of [800, 1200]) {
      const resized = source.clone().resize({ width })
      await resized.clone().avif({ quality: 50 }).toFile(`${file}-${width}.avif`)
      await resized.clone().webp({ quality: 76 }).toFile(`${file}-${width}.webp`)
    }
  })
  return ids.length
}

/** Los siete pasos en una sola tira, uno al lado del otro: el juego recorta el que toca. */
async function pixelStrip(drawing: Buffer) {
  const steps = await Promise.all(
    PIXEL_STEPS.map((size) =>
      sharp(drawing)
        .resize(size, size, { fit: 'fill', kernel: 'cubic' })
        .ensureAlpha()
        .raw()
        .toBuffer(),
    ),
  )
  const width = PIXEL_STEPS.reduce<number>((sum, size) => sum + size, 0)
  const height = Math.max(...PIXEL_STEPS)
  const strip = Buffer.alloc(width * height * 4)
  let left = 0
  PIXEL_STEPS.forEach((size, step) => {
    const pixels = steps[step]!
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const from = (y * size + x) * 4
        const to = (y * width + left + x) * 4
        // Cada cuadro es opaco o nada: un borde a medias se vería como suciedad.
        if (pixels[from + 3]! < 40) continue
        pixels.copy(strip, to, from, from + 3)
        strip[to + 3] = 255
      }
    }
    left += size
  })
  return sharp(strip, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
}

async function buildMonsters() {
  const drawings = new Map<number, Monster[]>()
  for (const row of await table('monsters', ['gfxId', 'm_flags', 'subareas'])) {
    const name = nameOf(row)
    const subAreaIds: number[] = row.subareas.Array
    // Fuera lo que nadie ve en el juego: sin zona, sin nombre o con el de una prueba.
    if (!name || /^[[!]|\d/.test(name) || subAreaIds.length === 0) continue
    const monster = { gfxId: row.gfxId, name, flags: row.m_flags, subAreaIds }
    drawings.set(row.gfxId, [...(drawings.get(row.gfxId) ?? []), monster])
  }
  const names = new Set<string>()
  const rows: [number, string, 0 | 1, string][] = []
  for (const [gfxId, all] of [...drawings].sort(([a], [b]) => a - b)) {
    // El archimonstruo comparte el dibujo del monstruo corriente: vale el nombre corriente.
    const monsters = all.filter((monster) => !(monster.flags & ARCHMONSTER_FLAG))
    const [first] = monsters
    if (!first || new Set(monsters.map((other) => other.name)).size > 1) continue
    const { name } = first
    if (all.every((monster) => monster.flags & QUEST_MONSTER_FLAG) || names.has(name)) continue
    names.add(name)
    // Sale en varias zonas: la pista es la de menor ID.
    const subArea = subAreas.get(Math.min(...first.subAreaIds))
    rows.push([gfxId, name, first.flags & BOSS_FLAG ? 1 : 0, subArea?.name ?? ''])
  }

  const images = await dofusdude.images(
    version,
    'monster',
    rows.map(([gfxId]) => gfxId),
  )
  await each(rows, async ([gfxId]) => {
    const full = path.join(OUT, `${gameImage('monstruo', gfxId)}.webp`)
    if (await exists(full)) return
    const source = images.get(gfxId)
    if (!source) return
    await writeFile(path.join(OUT, `${gameImage('pixeles', gfxId)}.png`), await pixelStrip(source))
    await sharp(source).webp({ quality: 90 }).toFile(full)
  })
  const drawn = rows.filter(([gfxId]) => images.has(gfxId))
  await writePool('monster-pool.json', drawn)
  return drawn.length
}

/** El mapamundi, de las 256 teselas del mundo 1 sin las filas vacías de abajo. */
async function buildWorld() {
  if (await exists(path.join(OUT, 'mundo-4000.webp'))) return
  const tiles: OverlayOptions[] = []
  await each(
    Array.from({ length: 256 }, (_, index) => index),
    async (index) => {
      const input = await original(`img/worlds/1/0.4/${index + 1}.jpg`)
      if (input) tiles.push({ input, left: (index % 16) * 250, top: Math.floor(index / 16) * 250 })
    },
  )
  const canvas = sharp({
    create: { width: 4000, height: 4000, channels: 3, background: '#000' },
  }).composite(tiles)
  const world = sharp(await canvas.png().toBuffer()).extract({
    left: 0,
    top: 0,
    width: WORLD.width,
    height: WORLD.height,
  })
  const base = await world.png().toBuffer()
  for (const width of [1600, 4000]) {
    // Solo WebP: lo pinta un canvas (components/games/world-map.ts), que no elige formato.
    const file = path.join(OUT, `mundo-${width}.webp`)
    await sharp(base).resize({ width }).webp({ quality: 70 }).toFile(file)
  }
}

/** El arte de la entrada, que va con la web: una captura de Sufokia y el Jalató Real a medio aclarar. */
async function buildArt() {
  const art = path.resolve('public/img/juegos')
  await mkdir(art, { recursive: true })
  const map = await capture(90707714)
  for (const width of [480, 800, 1200]) {
    const resized = map.clone().resize({ width })
    await resized
      .clone()
      .avif({ quality: 50 })
      .toFile(path.join(art, `mapa-${width}.avif`))
    await resized
      .clone()
      .webp({ quality: 76 })
      .toFile(path.join(art, `mapa-${width}.webp`))
  }
  const icon = async (kind: 'monster' | 'item', id: number) => {
    const image = (await dofusdude.images(version, kind, [id])).get(id)
    if (!image) throw new Error(`La versión ${version} de dofusdude no trae el icono ${kind} ${id}`)
    return image
  }
  const monster = await icon('monster', 74)
  const step = PIXEL_STEPS.indexOf(16)
  await sharp(await pixelStrip(monster))
    .extract({
      left: PIXEL_STEPS.slice(0, step).reduce<number>((sum, size) => sum + size, 0),
      top: 0,
      width: 16,
      height: 16,
    })
    .png({ compressionLevel: 9 })
    .toFile(path.join(art, 'monstruo.png'))
  // La «Ficha de la Feria del Trool» (objeto 15737, icono 1262), el icono de la sección.
  await sharp(await icon('item', 1262))
    .resize(96)
    .webp({ quality: 90 })
    .toFile(path.join(art, 'ficha.webp'))
}

const TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
}

async function upload() {
  const settings = readS3Settings(process.env)
  if (!settings) throw new Error('Faltan las variables S3_* del bucket donde subir las imágenes.')
  const client = new S3Client(s3ClientConfig(settings))
  const there = new Set<string>()
  for (let token: string | undefined, more = true; more;) {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: settings.bucket,
        Prefix: 'juegos/',
        ContinuationToken: token,
      }),
    )
    for (const object of page.Contents ?? []) there.add(object.Key!)
    token = page.NextContinuationToken
    more = token !== undefined
  }
  const files = (await readdir(OUT, { recursive: true })).filter((file) => path.extname(file))
  const fresh = files.filter((file) => !there.has(`juegos/${file}`))
  await each(fresh, async (file) => {
    await client.send(
      new PutObjectCommand({
        Bucket: settings.bucket,
        Key: `juegos/${file}`,
        Body: await readFile(path.join(OUT, file)),
        ContentType: TYPES[path.extname(file)]!,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    )
  })
  console.log(`Subidas ${fresh.length} imágenes a ${settings.bucket}; ya estaban ${there.size}.`)
}

for (const folder of ['mapas', 'monstruos', 'pixeles']) {
  await mkdir(path.join(OUT, folder), { recursive: true })
}
const maps = await buildMaps()
const monsters = await buildMonsters()
await buildWorld()
await buildArt()
console.log(`${maps} mapas y ${monsters} monstruos, en ${OUT}.`)
if (process.argv.includes('--upload')) await upload()
