// Genera en public/img/paginas el arte de las páginas sueltas (docs/agents/design/shell.md: News
// page, Not found page, Error pages y Offline page), descargado una vez de DofusDB y nunca enlazado.
// Lo que ya existe no se repite: para rehacer una imagen, se borra antes, y si la vieja ya se publicó
// se le cambia el nombre (src/lib/site/public-image-headers.ts).
// Uso: node scripts/build-page-scenes.ts
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const OUT = path.resolve('public/img/paginas')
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

const SMALL = 800
/** [mapa, x, y, ancho, alto]: el trozo que se ve, sin la firma de DofusDB de abajo. */
const PLACES: Record<string, [number, number, number, number, number]> = {
  // Las cavernas del Pueblo de los kanigs, donde está la Viajera perdida.
  cueva: [125045253, 330, 40, 1200, 740],
  maquina: [54171429, 440, 100, 1270, 790], // la máquina de vapor de Frigost
  zaap: [54172969, 440, 100, 1270, 790], // el zaap helado de Frigost
}

/** [look, dirección]: 1 mira a la derecha y 3 a la izquierda. */
const FIGURES: Record<string, [string, number]> = {
  viajera: ['{2640}', 3], // la Viajera perdida
  gripado: ['{2060}', 1], // el Mensajero gripado
  kwak: ['{308|||80}', 1], // el kwak de viento
}

async function place(name: string) {
  const [map, left, top, width, height] = PLACES[name]!
  if (existsSync(at(`${name}-${SMALL}.avif`))) return
  const full = await download(`https://api.dofusdb.fr/img/maps/1/${map}.jpg`)
  const cut = await sharp(full).extract({ left, top, width, height }).png().toBuffer()
  await sharp(cut)
    .avif({ quality: 55 })
    .toFile(at(`${name}-${width}.avif`))
  await sharp(cut)
    .resize({ width: SMALL })
    .avif({ quality: 50 })
    .toFile(at(`${name}-${SMALL}.avif`))
}

async function figure(name: string) {
  const file = at(`${name}.webp`)
  if (existsSync(file)) return
  const [look, direction] = FIGURES[name]!
  const hex = Buffer.from(look).toString('hex')
  const drawn = await download(
    `https://renderer.dofusdb.fr/look/${hex}/full/${direction}/1000_1000.png`,
  )
  // En dos pasos: sharp recorta después de escalar si van en la misma cadena.
  const cut = await sharp(drawn).trim().png().toBuffer()
  await sharp(cut)
    .resize({ height: 720, withoutEnlargement: true })
    .webp({ quality: 86 })
    .toFile(file)
}

await Promise.all([...Object.keys(PLACES).map(place), ...Object.keys(FIGURES).map(figure)])
