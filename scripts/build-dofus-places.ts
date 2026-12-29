// Genera en public/img/dofus el arte del índice /guias-dofus (docs/agents/design/achievements-dofus.md,
// Dofus guides index): el lugar del juego de cada Dofus, su huevo en grande y los jefes de las
// mazmorras que piden varios. Los lugares y los jefes se descargan una vez de DofusDB y nunca se
// enlazan; los huevos salen de public/img/game/dofus (128 px)
// y pasan por Real-ESRGAN (https://github.com/xinntao/Real-ESRGAN/releases, v0.2.5.0).
// Lo que ya existe no se repite: para rehacer una imagen, se borra antes, y si la vieja ya se publicó
// se le cambia el nombre (src/lib/site/public-image-headers.ts).
// Uso: node scripts/build-dofus-places.ts <carpeta de realesrgan-ncnn-vulkan>
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

import {
  BOSS_FIGURES,
  bossFigure,
  DOFUS_PLACES,
  EGG_SIZE,
  PLACE_WIDTHS,
} from '../src/lib/dofus-guides/places.ts'

const OUT = path.resolve('public/img/dofus')
const EGGS = path.resolve('public/img/game/dofus')
/** El lado mayor de un jefe. */
const BOSS_SIZE = 480
const at = (name: string) => path.join(OUT, name)

/** El mapa del juego donde se ve cada Dofus: uno de los de sus propias misiones. */
const MAPS: Record<string, number> = {
  dofawa: 188744199,
  'dofus-plateado': 190840837,
  'dofus-cacao': 196870144,
  dokoko: 157291520,
  'dofus-esmeralda': 153880321,
  'dofus-ocre': 28049408,
  'dofus-zanahowia': 99746310,
  'dofus-vigilante': 130025987,
  'dofus-de-los-hielos': 112204547,
  'dofus-turquesa': 154143489,
  'dofus-purpura': 136317698,
  dosaurio: 76288008,
  domakuro: 209192710,
  dorigami: 209458178,
  'dofus-vulbis': 171182084,
  'dofus-nebuloso': 148898305,
  'dofus-abisal': 169350144,
  'dofus-marfil': 183242244,
  'dofus-ebano': 173015560,
  'dofus-moteado': 211026178,
  'pinata-de-pino': 221778432,
}

async function download(url: string): Promise<Buffer> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(40_000) }).catch(() => null)
    if (response?.ok) return Buffer.from(await response.arrayBuffer())
    if (response?.status === 404 || attempt > 2)
      throw new Error(`${response?.status ?? 'sin respuesta'}: ${url}`)
  }
}

/** El lugar, sin el marco negro de los interiores a los lados ni la firma de DofusDB de abajo. */
async function place(name: string) {
  const files = PLACE_WIDTHS.map((width) => [width, at(`lugar-${name}-${width}.avif`)] as const)
  if (files.every(([, file]) => existsSync(file))) return
  const map = MAPS[name]
  if (!map) throw new Error(`Falta el mapa de ${name}`)
  const full = await download(`https://api.dofusdb.fr/img/maps/1/${map}.jpg`)
  const { width, height } = await sharp(full).metadata()
  const cut = await sharp(full)
    .extract({
      left: Math.round(width * 0.03),
      top: 0,
      width: Math.round(width * 0.94),
      height: Math.round(height * 0.92),
    })
    .png()
    .toBuffer()
  for (const [size, file] of files)
    await sharp(cut).resize({ width: size }).avif({ quality: 46 }).toFile(file)
}

/** Los huevos, cuatro veces más grandes. El halo va en la transparencia, que se agranda aparte. */
async function eggs(names: string[], esrgan: string) {
  const missing = names.filter((name) => !existsSync(at(`huevo-${name}.avif`)))
  if (!missing.length) return
  const work = mkdtempSync(path.join(tmpdir(), 'huevos-'))
  const [small, large] = [path.join(work, 'pequenos'), path.join(work, 'grandes')]
  mkdirSync(small)
  mkdirSync(large)
  const source = (name: string) => path.join(EGGS, `${name}.webp`)
  for (const name of missing)
    await sharp(source(name))
      .removeAlpha()
      .png()
      .toFile(path.join(small, `${name}.png`))
  execFileSync(
    path.join(esrgan, 'realesrgan-ncnn-vulkan'),
    ['-i', small, '-o', large, '-n', 'realesr-animevideov3', '-s', '4'],
    { cwd: esrgan, stdio: 'ignore' },
  )
  const size = { width: EGG_SIZE, height: EGG_SIZE }
  for (const name of missing) {
    const wide = await sharp(source(name))
      .ensureAlpha()
      .extractChannel(3)
      .resize(EGG_SIZE, EGG_SIZE, { kernel: 'cubic' })
      .png()
      .toBuffer()
    const alpha = await sharp(wide).blur(1.6).extractChannel(0).raw().toBuffer()
    const color = await sharp(path.join(large, `${name}.png`))
      .removeAlpha()
      .raw()
      .toBuffer()
    await sharp(color, { raw: { ...size, channels: 3 } })
      .joinChannel(alpha, { raw: { ...size, channels: 1 } })
      .avif({ quality: 60, effort: 6 })
      .toFile(at(`huevo-${name}.avif`))
  }
  rmSync(work, { recursive: true })
}

/** El jefe de cuerpo entero, como lo pinta DofusDB con su aspecto del juego, sin el aire de alrededor. */
async function boss(id: number) {
  const file = path.join('public', bossFigure(id)!)
  if (existsSync(file)) return
  const { look } = JSON.parse(
    (await download(`https://api.dofusdb.fr/monsters/${id}`)).toString(),
  ) as { look: string }
  const hex = Buffer.from(look).toString('hex')
  const full = await download(`https://renderer.dofusdb.fr/look/${hex}/full/1/600_600.png`)
  await sharp(await sharp(full).trim().toBuffer())
    .resize(BOSS_SIZE, BOSS_SIZE, { fit: 'inside', withoutEnlargement: true })
    .avif({ quality: 60, effort: 6 })
    .toFile(file)
}

const [esrgan] = process.argv.slice(2)
if (!esrgan)
  throw new Error('Uso: node scripts/build-dofus-places.ts <carpeta de realesrgan-ncnn-vulkan>')
mkdirSync(OUT, { recursive: true })
const names = [...new Set(Object.values(DOFUS_PLACES))]
await Promise.all([
  ...names.map(place),
  ...BOSS_FIGURES.map(boss),
  eggs(names, path.resolve(esrgan)),
])
