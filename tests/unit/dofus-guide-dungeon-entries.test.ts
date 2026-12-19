import { describe, expect, it } from 'vitest'

import { dungeonNeedEntries, type DofusGuideDoc } from '@/lib/dofus-guides/page'
import type { RichTextState } from '@/lib/guides/page'

// Las mazmorras que pide «Necesitarás» para el planificador: las notas que van como mazmorra,
// con las de rango de nivel seguidas juntas en una entrada.

const text = (value: string): RichTextState => ({
  root: {
    type: 'root',
    direction: null,
    format: '',
    indent: 0,
    version: 1,
    children: [
      {
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        children: [{ type: 'text', text: value, format: 0, version: 1 }],
      },
    ],
  },
})

const note = (line: string) => ({ blockType: 'needNote' as const, text: text(line) })
type Groups = NonNullable<NonNullable<DofusGuideDoc['needs']>['groups']>
const entriesOf = (groups: Groups) => dungeonNeedEntries({ needs: { title: null, groups } })

describe('dungeonNeedEntries', () => {
  it('cada nota de mazmorra es una entrada de una opción, en el orden de la guía', () => {
    expect(
      entriesOf([
        {
          name: 'mazmorras',
          rows: [note('1 x Mazmorra Wey Wabbit.'), note('Antro del Dragocerdo.')],
        },
        { name: 'combates', rows: [note('2 x combates.'), note('1 x Mazmorra Kutulú.')] },
        { name: 'otros', rows: [note('Piedras de alma de jefes de mazmorra.')] },
      ]),
    ).toEqual([
      [{ label: 'Mazmorra Wey Wabbit' }],
      [{ label: 'Antro del Dragocerdo' }],
      [{ label: 'Mazmorra Kutulú' }],
    ])
  })

  it('las notas seguidas con un rango de nivel son una entrada con varias opciones', () => {
    expect(
      entriesOf([
        {
          name: 'mazmorras',
          rows: [
            note('Nivel 80 al 114: Malefíscof.'),
            note('Nivel 115 al 139: Fraktal.'),
            note('Nivel 180+: Templo del Dios Kao.'),
            note('Antro del Dragocerdo.'),
            note('Nivel 20 a 119: Fundición de los waddictos.'),
            note('Nivel 190 al 200: Toxoliat.'),
          ],
        },
      ]),
    ).toEqual([
      [
        { label: 'Nivel 80 al 114: Malefíscof', range: 'Nivel 80 al 114' },
        { label: 'Nivel 115 al 139: Fraktal', range: 'Nivel 115 al 139' },
        { label: 'Nivel 180+: Templo del Dios Kao', range: 'Nivel 180+' },
      ],
      [{ label: 'Antro del Dragocerdo' }],
      [
        { label: 'Nivel 20 a 119: Fundición de los waddictos', range: 'Nivel 20 a 119' },
        { label: 'Nivel 190 al 200: Toxoliat', range: 'Nivel 190 al 200' },
      ],
    ])
  })

  it('un grupo nuevo abre otra entrada, aunque siga un rango; los objetos no cortan ni cuentan', () => {
    expect(
      entriesOf([
        {
          name: 'mazmorras',
          rows: [
            note('Nivel 80 al 114: Malefíscof.'),
            { blockType: 'needItem', quantity: 1, name: 'Llave' } as never,
            note('Nivel 115 al 139: Fraktal.'),
          ],
        },
        { name: 'mazmorras', rows: [note('Nivel 140 al 179: Kimbo.')] },
      ]),
    ).toEqual([
      [
        { label: 'Nivel 80 al 114: Malefíscof', range: 'Nivel 80 al 114' },
        { label: 'Nivel 115 al 139: Fraktal', range: 'Nivel 115 al 139' },
      ],
      [{ label: 'Nivel 140 al 179: Kimbo', range: 'Nivel 140 al 179' }],
    ])
  })

  it('sin Necesitarás, ninguna', () => {
    expect(dungeonNeedEntries({ needs: null })).toEqual([])
  })
})
