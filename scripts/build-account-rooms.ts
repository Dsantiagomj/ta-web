// Genera en public/img/cuenta la sala de cada tema (docs/agents/design/accounts.md, `/cuenta`): el
// interior de un merkasako del juego, descargado una vez de DofusDB y nunca enlazado.
// Lo que ya existe no se repite: para rehacer una imagen, se borra antes, y si la vieja ya se publicó
// se le cambia el nombre (src/lib/site/public-image-headers.ts).
// Uso: node scripts/build-account-rooms.ts
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp, { type Region } from 'sharp'

const OUT = path.resolve('public/img/cuenta')
mkdirSync(OUT, { recursive: true })

/** El trozo del mapa que se ve, sin la firma de DofusDB de abajo. */
const ROOM = { left: 0, top: 0, width: 1910, height: 905 }
/** La miniatura del tema en Perfil: la sala sin lo que sobra alrededor. */
const WIDE_THUMB = { left: 330, top: 40, width: 1240, height: 775 }
const TIGHT_THUMB = { left: 440, top: 60, width: 1040, height: 650 }

/** Cada tema con su mapa del juego y el recorte de su miniatura. */
const ROOMS = {
  amakna: [162793486, WIDE_THUMB],
  arcano: [162793490, WIDE_THUMB],
  bonta: [162793498, TIGHT_THUMB],
  brakmar: [162791450, TIGHT_THUMB],
  ocre: [162793482, WIDE_THUMB],
} as const

async function room(theme: string, map: number, thumb: Region) {
  const file = (width: number) => path.join(OUT, `sala-${theme}-${width}.avif`)
  if ([320, 1000, 1910].every((width) => existsSync(file(width)))) return
  const response = await fetch(`https://api.dofusdb.fr/img/maps/1/${map}.jpg`, {
    signal: AbortSignal.timeout(40_000),
  })
  if (!response.ok) throw new Error(`${response.status}: ${theme}`)
  const cut = await sharp(Buffer.from(await response.arrayBuffer()))
    .extract(ROOM)
    .png()
    .toBuffer()
  await sharp(cut).avif({ quality: 54 }).toFile(file(1910))
  await sharp(cut).resize({ width: 1000 }).avif({ quality: 50 }).toFile(file(1000))
  await sharp(cut).extract(thumb).resize(320, 200).avif({ quality: 55 }).toFile(file(320))
}

await Promise.all(Object.entries(ROOMS).map(([theme, [map, thumb]]) => room(theme, map, thumb)))
