import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { MAX_CLOCK_SKEW_MS } from '@/lib/checklists/progress/merge'
import { MAX_ENTRIES, parseEntries } from '@/lib/members/progress'

// PROG-4. Cada entrada que llega al servidor se valida por su tipo con las mismas reglas que el
// cliente (claves de ./checklists/progress), y su hora se corrige con clampFutureTimes.
const NOW = 1_800_000_000_000
const STEP = randomUUID()

const parse = (entries: unknown) => parseEntries(entries, NOW)
const accepted = (entry: unknown) => {
  const result = parse([entry])
  return result.ok ? result.entries[0] : undefined
}
const rejectedIndexes = (entries: unknown[]) => {
  const result = parse(entries)
  return result.ok ? undefined : result
}

describe('parseEntries', () => {
  it('la misión de quien no comparte sus checklists lleva la suya delante', () => {
    const entry = (key: string) => ({ kind: 'quest', key, at: 1, value: { o: 'done' } })
    expect(parse([entry('7:345'), entry('7:-3')])).toMatchObject({ ok: true })
    for (const key of ['7:', ':345', 'x:345', '7:8:345']) {
      expect(parse([entry(key)])).toMatchObject({ ok: false, indexes: [0] })
    }
  })

  it('acepta una entrada de cada tipo', () => {
    const result = parse([
      { kind: 'quest', key: '1234', at: NOW - 1, value: { o: 'done', by: { c: 7, s: STEP } } },
      { kind: 'quest', key: '-5', at: NOW - 1, value: { o: 2 } },
      { kind: 'step', key: STEP, at: NOW - 1, value: { done: true, auto: true } },
      { kind: 'prereq', key: '12:llave', at: NOW - 1 },
      { kind: 'owned', key: '17994', at: NOW - 1 },
      { kind: 'owned', key: `17994@orden#${STEP}`, at: NOW - 1 },
      { kind: 'owned', key: 'x:una llave#pre', at: NOW - 1 },
      { kind: 'soul', key: '4321', at: NOW - 1 },
    ])
    expect(result.ok).toBe(true)
  })

  it('una marca de borrado no lleva valor y guarda removed', () => {
    expect(accepted({ kind: 'owned', key: '17994', at: 5, removed: true })).toMatchObject({
      kind: 'owned',
      key: '17994',
      removed: true,
    })
    expect(
      rejectedIndexes([{ kind: 'owned', key: '1', at: 5, removed: true, value: true }]),
    ).toBeTruthy()
  })

  it.each([
    ['tipo desconocido', { kind: 'otro', key: '1', at: 1 }],
    ['misión que no es un entero', { kind: 'quest', key: '12a', at: 1, value: { o: 'done' } }],
    ['misión sin valor', { kind: 'quest', key: '12', at: 1 }],
    ['objetivo negativo', { kind: 'quest', key: '12', at: 1, value: { o: -1 } }],
    ['paso que no es un UUID', { kind: 'step', key: '12', at: 1, value: { done: true } }],
    ['paso sin done', { kind: 'step', key: STEP, at: 1, value: {} }],
    ['prerrequisito sin checklist', { kind: 'prereq', key: 'llave', at: 1 }],
    ['objeto que no es un id ni «x:»', { kind: 'owned', key: 'espada', at: 1 }],
    ['objeto con un paso que no es UUID ni pre', { kind: 'owned', key: '12#3', at: 1 }],
    ['alma con letras', { kind: 'soul', key: 'abc', at: 1 }],
    ['alma negativa', { kind: 'soul', key: '-3', at: 1 }],
    ['clave de más de 200 caracteres', { kind: 'prereq', key: `1:${'a'.repeat(200)}`, at: 1 }],
    ['hora con decimales', { kind: 'soul', key: '1', at: 1.5 }],
    ['hora negativa', { kind: 'soul', key: '1', at: -1 }],
    ['hora que no es un número', { kind: 'soul', key: '1', at: '1' }],
    ['valor en un tipo sin valor', { kind: 'soul', key: '1', at: 1, value: 3 }],
    ['entrada que no es un objeto', 'texto'],
  ])('rechaza: %s', (_name, entry) => {
    expect(rejectedIndexes([entry])).toMatchObject({ error: 'invalid_entries', indexes: [0] })
  })

  it('dice en qué posiciones fallan, sin devolver su contenido', () => {
    const result = rejectedIndexes([
      { kind: 'soul', key: '1', at: 1 },
      { kind: 'soul', key: 'x', at: 1 },
      { kind: 'soul', key: 'y', at: 1 },
    ])
    expect(result).toEqual({ ok: false, error: 'invalid_entries', indexes: [1, 2] })
  })

  it('admite exactamente MAX_ENTRIES y rechaza una más', () => {
    const entry = (n: number) => ({ kind: 'soul', key: String(n), at: 1 })
    expect(parse(Array.from({ length: MAX_ENTRIES }, (_, n) => entry(n))).ok).toBe(true)
    expect(parse(Array.from({ length: MAX_ENTRIES + 1 }, (_, n) => entry(n)))).toEqual({
      ok: false,
      error: 'too_many_entries',
    })
  })

  it('pide una lista', () => {
    expect(parse({})).toMatchObject({ ok: false, error: 'invalid_entries' })
    expect(parse(undefined)).toMatchObject({ ok: false, error: 'invalid_entries' })
  })

  it('trae a ahora una hora más de cinco minutos en el futuro, borrados incluidos', () => {
    expect(accepted({ kind: 'soul', key: '1', at: NOW + MAX_CLOCK_SKEW_MS + 1 })?.at).toBe(NOW)
    expect(accepted({ kind: 'soul', key: '1', at: NOW + MAX_CLOCK_SKEW_MS })?.at).toBe(
      NOW + MAX_CLOCK_SKEW_MS,
    )
    expect(
      accepted({ kind: 'soul', key: '1', at: NOW + 10 * MAX_CLOCK_SKEW_MS, removed: true })?.at,
    ).toBe(NOW)
  })

  it('guarda los valores con la forma que lee el cliente', () => {
    expect(accepted({ kind: 'soul', key: '1', at: 1 })).toMatchObject({
      value: true,
      removed: false,
    })
    expect(accepted({ kind: 'step', key: STEP, at: 1, value: { done: false } })).toMatchObject({
      value: { done: false },
    })
  })
})

describe('parseEntries y el contador de almas', () => {
  const soul = (value?: unknown) => ({
    kind: 'soul',
    key: '9',
    at: NOW - 1,
    ...(value !== undefined && { value }),
  })
  const valueOf = (entry: unknown, premium: boolean) => {
    const result = parseEntries([entry], NOW, premium)
    return result.ok ? result.entries[0]!.value : result
  }

  it('sigue aceptando una alma sin valor o con true, con o sin Premium', () => {
    for (const premium of [true, false]) {
      expect(valueOf(soul(), premium)).toBe(true)
      expect(valueOf(soul(true), premium)).toBe(true)
    }
  })

  it('con Premium guarda {n} de 2 a 999', () => {
    expect(valueOf(soul({ n: 2 }), true)).toEqual({ n: 2 })
    expect(valueOf(soul({ n: 999 }), true)).toEqual({ n: 999 })
  })

  it('sin Premium un {n} válido se guarda como true, sin error', () => {
    expect(valueOf(soul({ n: 5 }), false)).toBe(true)
    expect(valueOf(soul({ n: 5 }), false)).toBe(true)
  })

  it.each([
    ['n de texto', { n: 'x' }],
    ['n = 1', { n: 1 }],
    ['n = 1000', { n: 1000 }],
    ['n con decimales', { n: 2.5 }],
    ['n = 0', { n: 0 }],
    ['claves de más', { n: 2, extra: 1 }],
    ['sin n', {}],
    ['una lista', [2]],
    ['false', false],
  ])('rechaza un valor de alma con %s, con y sin Premium', (_name, value) => {
    for (const premium of [true, false]) {
      expect(rejectedIndexesFor(soul(value), premium)).toMatchObject({ indexes: [0] })
    }
  })

  it('el contador no se admite en otros tipos', () => {
    expect(rejectedIndexes([{ kind: 'owned', key: '1', at: 1, value: { n: 3 } }])).toBeTruthy()
  })
})

function rejectedIndexesFor(entry: unknown, premium: boolean) {
  const result = parseEntries([entry], NOW, premium)
  return result.ok ? undefined : result
}
