// Genera en public/img/entrar el arte de las pantallas de /entrar (docs/agents/design/accounts.md,
// Sign-in and sign-up): los sitios del juego y los personajes que esperan en cada uno, descargados
// una vez de DofusDB y nunca enlazados. Los que ya usa la portada (la sala de Nidas, la Feria del
// Trool, la isla de Otomai y Torrente-Arcano) salen de public/img/inicio.
// Lo que ya existe no se repite: para rehacer una imagen, se borra antes, y si la vieja ya se publicó
// se le cambia el nombre (src/lib/site/public-image-headers.ts).
// Uso: node scripts/build-entrar-art.ts
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const OUT = path.resolve('public/img/entrar')
mkdirSync(OUT, { recursive: true })
const at = (name: string) => path.join(OUT, name)

async function download(url: string): Promise<Buffer> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(40_000) }).catch(() => null)
    if (response?.ok) return Buffer.from(await response.arrayBuffer())
    if (response?.status === 404 || attempt > 2)
      throw new Error(`${response?.status ?? 'sin respuesta'}: ${url}`)
  }
}

/** [mapa, x, y, ancho, alto, anchos]: el trozo que se ve, sin la firma de DofusDB de abajo. */
const PLACES: Record<string, [number, number, number, number, number, number[]]> = {
  // El portón de la Taberna Prohibida, donde está su guardia («Nada es 100% negro ni 100% blanco»).
  porton: [206308353, 0, 0, 1910, 905, [900, 1910]],
  taberna: [211293184, 290, 0, 1490, 850, [900, 1490]], // por dentro
  templo: [241445377, 0, 0, 1910, 905, [900, 1910]], // la puerta del final del Templo Celeste
  buzon: [111149062, 0, 0, 1910, 905, [900, 1910]], // el buzón de «Corre con correos»
  llaves: [160697344, 420, 20, 1080, 800, [720, 1080]], // el despacho del Amo de las llaves
}

/** Cada personaje: [look, direcciones]. 1 mira a la derecha y 3 a la izquierda, al formulario. */
const FIGURES: Record<string, [string, number[]]> = {
  guardia: ['{6080}', [1, 3]],
  ganymed: ['{4924|||70}', [1, 3]],
  tofu: ['{556|||110}', [3]],
  amo: ['{1780|||110}', [1, 3]],
  'cliente-1': ['{5728}', [1]],
  'cliente-2': ['{5851}', [3]],
  nidas: ['{2730}', [3]],
  trool: ['{377}', [3]],
  otomai: ['{891|||84}', [3]],
}
const SIDE: Record<number, string> = { 1: 'derecha', 3: 'izquierda' }

async function place(name: string) {
  const [map, left, top, width, height, sizes] = PLACES[name]!
  if (sizes.every((size) => existsSync(at(`${name}-${size}.avif`)))) return
  const full = await download(`https://api.dofusdb.fr/img/maps/1/${map}.jpg`)
  const cut = await sharp(full).extract({ left, top, width, height }).png().toBuffer()
  for (const size of sizes)
    await sharp(cut)
      .resize({ width: size })
      .avif({ quality: 48 })
      .toFile(at(`${name}-${size}.avif`))
}

async function figure(name: string, look: string, direction: number) {
  const file = at(`${name}-${SIDE[direction]}.avif`)
  if (existsSync(file)) return
  const hex = Buffer.from(look).toString('hex')
  const drawn = await download(
    `https://renderer.dofusdb.fr/look/${hex}/full/${direction}/1000_1000.png`,
  )
  // En dos pasos: sharp recorta después de escalar si van en la misma cadena.
  const cut = await sharp(drawn).trim().png().toBuffer()
  await sharp(cut)
    .resize({ height: 760, withoutEnlargement: true })
    .avif({ quality: 60 })
    .toFile(file)
}

/** La carta que el tofu echa al buzón: el objeto «Carta de la nobleza». */
async function letter() {
  if (existsSync(at('carta.avif'))) return
  const query = 'https://api.dofusdb.fr/items?name.es=Carta%20de%20la%20nobleza&$limit=1'
  const { data } = JSON.parse(String(await download(query))) as {
    data: { img: string; imgset?: { url: string }[] }[]
  }
  const item = data[0]
  if (!item) throw new Error('No está la «Carta de la nobleza».')
  await sharp(await download(item.imgset?.at(-1)?.url ?? item.img))
    .avif({ quality: 60 })
    .toFile(at('carta.avif'))
}

await Promise.all([
  ...Object.keys(PLACES).map(place),
  ...Object.entries(FIGURES).flatMap(([name, [look, directions]]) =>
    directions.map((direction) => figure(name, look, direction)),
  ),
  letter(),
])
