import { readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

// Quien no lee los enlaces del <head> (rastreadores, marcadores, iOS antiguos) pide los iconos por
// su dirección de siempre. Los hace scripts/build-icons.ts con los mismos dibujos.
const icon = (name: string) => readFileSync(`src/app/(frontend)/${name}`)

it('/favicon.ico lleva dentro el PNG de la pestaña', () => {
  const ico = readFileSync('public/favicon.ico')
  // Cabecera: reservado, tipo icono, una imagen.
  expect([0, 2, 4].map((at) => ico.readUInt16LE(at))).toEqual([0, 1, 1])
  expect([ico[6], ico[7]]).toEqual([32, 32])
  const [size, start] = [ico.readUInt32LE(14), ico.readUInt32LE(18)]
  expect(ico.subarray(start, start + size).equals(icon('icon1.png'))).toBe(true)
  expect(ico).toHaveLength(start + size)
})

it.each(['apple-touch-icon.png', 'apple-touch-icon-precomposed.png'])(
  '/%s es el icono de iOS',
  (name) => {
    expect(readFileSync(`public/${name}`).equals(icon('apple-icon.png'))).toBe(true)
  },
)
