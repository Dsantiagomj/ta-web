import { describe, expect, it } from 'vitest'

import { checklistDetails } from '@/lib/checklists/details'

// Los detalles que cada paso enseña al lado de sus misiones: quién las da, dónde, y sus objetivos
// con sus coordenadas.

describe('checklistDetails', () => {
  it('da por cada misión el PNJ y la posición de inicio y sus objetivos aplanados, sin marcas de DofusDB, con su subzona', () => {
    const details = checklistDetails(
      [
        {
          dofusId: 1213,
          startPositions: [{ npcId: 1, npcName: 'Wello', x: -5, y: -5 }],
          stages: [
            {
              dofusId: 1,
              objectives: [
                {
                  dofusId: 1,
                  kind: 'npc',
                  text: 'Ve a ver a {npc,1}',
                  x: -5,
                  y: -5,
                  subAreaId: 31,
                },
              ],
            },
            {
              dofusId: 2,
              objectives: [
                {
                  dofusId: 2,
                  kind: 'fight',
                  text: 'Vence a 1 x Rey Nidas',
                  x: null,
                  y: null,
                  subAreaId: 99,
                },
              ],
            },
          ],
        },
        { dofusId: 1300, startPositions: [], stages: [] },
      ],
      { npc: { 1: 'Wello' }, item: {}, monster: {} },
      { 31: 'Anutropía' },
    )

    expect(details).toEqual({
      q: {
        1213: [
          'Wello',
          -5,
          -5,
          [
            // El nombre de la subzona del objetivo; si no está guardada, ninguno
            ['npc', 'Ve a ver a Wello', -5, -5, 'Anutropía'],
            ['fight', 'Vence a 1 x Rey Nidas', null, null, null],
          ],
        ],
        1300: [null, null, null, []],
      },
    })
  })
})
