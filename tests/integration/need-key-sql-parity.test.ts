import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { readNoteItems } from '@/lib/achievements/queries'
import { needKey } from '@/lib/guides/need-notes'

import { startPayload } from './payload'

// needKey (JS) y folded() (SQL de readNoteItems) tienen que dar la misma clave para el mismo
// texto: si no, una nota casa en la página de la guía y no en el catálogo, o al revés.

let payload: Payload

// Un objeto del catálogo y, por cada uno, cómo puede escribirlo Torre en una nota.
const CASES: { id: number; name: string; written: string[] }[] = [
  {
    id: 991_001,
    name: 'Tejido de rata kekomepoko',
    written: [
      'Tejido de rata kekomepoko-',
      'tejido de rata kekomepoko',
      'Tejido de rata kekomepoko:',
    ],
  },
  {
    id: 991_002,
    name: "Tentáculo de n'yalg",
    written: ['Tentáculo de N’yalg', "tentaculo de N'YALG"],
  },
  { id: 991_003, name: 'Píxel de Fraktal', written: ['pixel de fraktal', 'PÍXEL  de   Fraktal'] },
  { id: 991_004, name: 'Ojo de arpilla', written: ['  Ojo de arpilla: ', 'Ojo de arpilla.'] },
]

beforeAll(async () => {
  payload = await startPayload()
  await payload.delete({
    collection: 'items',
    where: { dofusId: { in: CASES.map((entry) => entry.id) } },
  })
  for (const { id, name } of CASES) {
    await payload.create({ collection: 'items', data: { dofusId: id, name } })
  }
})

afterAll(async () => {
  await payload.delete({
    collection: 'items',
    where: { dofusId: { in: CASES.map((entry) => entry.id) } },
  })
})

describe('needKey y el SQL de readNoteItems dan la misma clave', () => {
  for (const { name, written } of CASES) {
    for (const label of written) {
      it(`«${label}» casa con «${name}» y su clave es la de needKey`, async () => {
        const found = await readNoteItems(payload, [label])
        expect([...found.keys()]).toEqual([needKey(label)])
        expect([...found.values()].map((doc) => doc.name)).toEqual([name])
      })
    }
  }

  it('el nombre del catálogo con puntuación lo casa una nota sin ella', async () => {
    const odd = await payload.create({
      collection: 'items',
      data: { dofusId: 991_005, name: 'Kama del bosque-' },
    })
    try {
      const found = await readNoteItems(payload, ['Kama del bosque'])
      expect(found.get(needKey('Kama del bosque'))?.id).toBe(odd.id)
    } finally {
      await payload.delete({ collection: 'items', id: odd.id })
    }
  })
})
