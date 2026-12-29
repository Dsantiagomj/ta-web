// Genera en public/img/game/cuerpos la figura de cada clase y sexo, para la escena de la cuenta
// (docs/agents/design/accounts.md): el dibujo de DofusDB con los colores de fábrica de la clase,
// descargado una vez y nunca enlazado. Se llaman como las cabezas (src/lib/members/breeds.ts).
// Uso: node scripts/build-class-figures.ts
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

import { BREEDS } from '../src/lib/members/breeds.ts'

const OUT = path.resolve('public/img/game/cuerpos')
mkdirSync(OUT, { recursive: true })

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${response.status}: ${url}`)
  return response
}

interface Look {
  id: number
  maleLook: string
  femaleLook: string
  maleColors: number[]
  femaleColors: number[]
}
const { data } = (await (await get('https://api.dofusdb.fr/breeds?$limit=50')).json()) as {
  data: Look[]
}

/**
 * El primer rostro de cada clase, que DofusDB no da: el que llevan los NPC del juego con ese cuerpo.
 * Hasta el Steamer van seguidos, ocho por sexo.
 */
const FACES: Record<number, [number, number]> = {
  16: [3183, 3191],
  17: [3289, 3297],
  18: [3502, 3510],
  20: [3095, 3143],
}
const face = (id: number): [number, number] =>
  FACES[id] ?? [2012 + (id - 1) * 16, 2020 + (id - 1) * 16]

/** DofusDB aún no dibuja al Belíade: contesta con una imagen vacía. */
const MISSING = ['beliade']

/** «{1|80||55}» (esqueleto, pieles, colores y escala) con su rostro y sus colores. */
const dressed = (look: string, head: number, colors: number[]) =>
  look.replace('||', `,${head}|${colors.map((color, i) => `${i + 1}=${color}`).join(',')}|`)

for (const { id, slug } of BREEDS) {
  if (MISSING.includes(slug)) continue
  const found = data.find((breed) => breed.id === id)
  if (!found) throw new Error(`DofusDB no tiene la clase ${slug}`)
  const figures = {
    hombre: dressed(found.maleLook, face(id)[0], found.maleColors),
    mujer: dressed(found.femaleLook, face(id)[1], found.femaleColors),
  }
  for (const [gender, look] of Object.entries(figures)) {
    const hex = Buffer.from(look).toString('hex')
    const file = await get(`https://renderer.dofusdb.fr/look/${hex}/full/1/600_600.png`)
    const { data: pixels, info } = await sharp(Buffer.from(await file.arrayBuffer()))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    // Sin la sombra del suelo, que sobre el sitio del juego se vería como una mancha.
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i + 3] <= 100 && pixels[i] + pixels[i + 1] + pixels[i + 2] < 90) pixels[i + 3] = 0
    const cut = await sharp(pixels, { raw: info }).png().toBuffer()
    await sharp(await sharp(cut).trim().png().toBuffer())
      .resize({ height: 480, withoutEnlargement: true })
      .avif({ quality: 60 })
      .toFile(path.join(OUT, `${slug}-${gender}.avif`))
  }
}
