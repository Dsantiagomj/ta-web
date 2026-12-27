import { describe, expect, it } from 'vitest'

import { gameRows, gameTexts } from '@/lib/dofusdude/game-rows'

const bytes = (value: unknown) =>
  new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value))

const row = (className: string, data: object) => ({
  rid: 1,
  type: { class: className, ns: 'Core', asm: 'Core' },
  data,
})
const table = (...rows: object[]) => ({
  m_Name: 'Root',
  objectsById: { m_keys: { Array: [1] } },
  references: { version: 2, RefIds: rows },
})

describe('gameRows', () => {
  it('da los datos de cada fila con su clase', () => {
    const file = bytes(table(row('QuestData', { id: 18 }), row('QuestData', { id: 26 })))

    expect([...gameRows('quests', file, ['id'])]).toEqual([
      { className: 'QuestData', id: 18 },
      { className: 'QuestData', id: 26 },
    ])
  })

  it('no se confunde con llaves, corchetes, comillas ni barras dentro de un texto', () => {
    const criterion = 'a}]{["\\"\\\\ ñ€'
    const file = bytes(table(row('QuestData', { id: 1, criterion }), row('QuestData', { id: 2 })))

    expect([...gameRows('quests', file, ['id'])]).toEqual([
      { className: 'QuestData', id: 1, criterion },
      { className: 'QuestData', id: 2 },
    ])
  })

  it('lee también un archivo con espacios y saltos de línea', () => {
    const file = bytes(JSON.stringify(table(row('QuestData', { id: 1 })), null, 2))

    expect([...gameRows('quests', file, ['id'])]).toEqual([{ className: 'QuestData', id: 1 }])
  })

  it('con clases, deja fuera las demás filas', () => {
    const file = bytes(table(row('ItemData', { id: 1 }), row('EffectInstanceDice', { diceNum: 3 })))

    expect([...gameRows('items', file, ['id'], ['ItemData'])]).toEqual([
      { className: 'ItemData', id: 1 },
    ])
  })

  it('falla si falta un campo: el formato cambió', () => {
    const file = bytes(table(row('QuestData', { id: 1 })))

    expect(() => [...gameRows('quests', file, ['id', 'nameId'])]).toThrow(/quests.*nameId/)
  })

  it('falla si no hay filas, si no es una tabla o si el archivo está cortado', () => {
    const whole = bytes(table(row('QuestData', { id: 1 }), row('QuestData', { id: 2 })))

    expect(() => [...gameRows('quests', bytes(table()), ['id'])]).toThrow(/quests.*filas/)
    expect(() => [...gameRows('quests', bytes({ otra: 1 }), ['id'])]).toThrow(/quests/)
    expect(() => [...gameRows('quests', whole.subarray(0, whole.length - 12), ['id'])]).toThrow(
      /quests.*cortado/,
    )
  })
})

describe('gameTexts', () => {
  it('da el texto en español de un ID, o null si no está o está vacío', () => {
    const text = gameTexts(bytes({ entries: { '5': 'La grafiosis', '6': '' } }))

    expect(text(5)).toEqual({ es: 'La grafiosis' })
    expect(text(6)).toBeNull()
    expect(text(7)).toBeNull()
  })

  it('falla si el archivo no trae textos', () => {
    expect(() => gameTexts(bytes({ textos: {} }))).toThrow(/es\.json/)
    expect(() => gameTexts(bytes({ entries: {} }))).toThrow(/es\.json/)
  })
})
