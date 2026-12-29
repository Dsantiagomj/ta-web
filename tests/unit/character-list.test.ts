import { describe, expect, it } from 'vitest'

import type { Character } from '@/lib/checklists/progress/character'
import {
  characterGroups,
  foldsByServer,
  hasSearch,
  noteRecent,
  readRecent,
  RECENT_CHARACTERS_KEY,
} from '@/lib/checklists/progress/character-list'

// Cómo se ordena la lista de «Personaje activo» y la de «Progreso de»: hasta cuatro personajes,
// tal cual; desde el quinto, con buscador, los últimos usados arriba y los demás por nombre.
const one = (name: string, server: string | null = 'Mikhal'): Character => ({
  id: name.toLowerCase(),
  name,
  server,
  head: null,
  readOnly: false,
})
const five = [one('Zoe'), one('Ana'), one('Lin'), one('Élan', 'Dakal'), one('Kiwi', null)]
const names = (groups: ReturnType<typeof characterGroups>) =>
  groups.map((g) => [g.title, g.list.map((c) => c.name)])

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('characterGroups', () => {
  it('con cuatro no hay buscador ni grupos: el orden de la cuenta', () => {
    const four = { v: 1 as const, active: 'lin', list: five.slice(0, 4) }
    expect(hasSearch(four)).toBe(false)
    expect(names(characterGroups(four, ['ana', 'zoe']))).toEqual([
      [null, ['Zoe', 'Ana', 'Lin', 'Élan']],
    ])
  })

  it('con el quinto salen el buscador, «Recientes» con el activo primero y los demás por nombre', () => {
    const all = { v: 1 as const, active: 'lin', list: five }
    expect(hasSearch(all)).toBe(true)
    // «borrado» ya no está en la cuenta; el activo no se repite; tres como mucho.
    expect(names(characterGroups(all, ['zoe', 'borrado', 'lin', 'ana', 'kiwi']))).toEqual([
      ['recent', ['Lin', 'Zoe', 'Ana']],
      ['rest', ['Élan', 'Kiwi']],
    ])
  })

  it('sin cambios apuntados todavía no hay grupos: el activo y los demás por nombre', () => {
    const all = { v: 1 as const, active: 'lin', list: five }
    expect(names(characterGroups(all, []))).toEqual([[null, ['Lin', 'Ana', 'Élan', 'Kiwi', 'Zoe']]])
  })

  it('el buscador mira el nombre y el servidor, sin tildes ni mayúsculas', () => {
    const all = { v: 1 as const, active: 'lin', list: five }
    expect(names(characterGroups(all, ['zoe'], ' ELAN '))).toEqual([[null, ['Élan']]])
    expect(names(characterGroups(all, ['zoe'], 'dakal'))).toEqual([[null, ['Élan']]])
    expect(names(characterGroups(all, ['zoe'], 'nadie'))).toEqual([])
  })

  it('el buscador también mira la clase, y todas las palabras tienen que estar', () => {
    const head = (slug: string) => `/img/game/cabezas/${slug}.webp`
    const list = [
      { ...one('Zoe', 'Dakal'), head: head('ocra-mujer') },
      { ...one('Ana', 'Mikhal'), head: head('ocra-hombre') },
      { ...one('Lin', 'Dakal'), head: head('beliade-mujer') },
    ]
    const all = { v: 1 as const, active: 'lin', list: [...list, one('Kiwi', null), one('Uma')] }
    expect(names(characterGroups(all, [], 'ocra'))).toEqual([[null, ['Ana', 'Zoe']]])
    expect(names(characterGroups(all, [], 'Dakal ocra'))).toEqual([[null, ['Zoe']]])
    expect(names(characterGroups(all, [], 'belíade'))).toEqual([[null, ['Lin']]])
    // El resto de la ruta de la cabeza no cuenta.
    expect(names(characterGroups(all, [], 'mujer'))).toEqual([])
    expect(names(characterGroups(all, [], 'img'))).toEqual([])
  })

  it('los nombres con número van en orden de número', () => {
    const list = ['Lin', 'Kiwi 10', 'Kiwi 2', 'Kiwi 1', 'Kiwi 11'].map((name) => one(name))
    expect(names(characterGroups({ v: 1, active: 'lin', list }, []))).toEqual([
      [null, ['Lin', 'Kiwi 1', 'Kiwi 2', 'Kiwi 10', 'Kiwi 11']],
    ])
  })
})

describe('los últimos usados', () => {
  it('apunta el nuevo y el que se deja, sin repetir y con tope', () => {
    const storage = memory()
    noteRecent(storage, 'ana', 'lin')
    expect(readRecent(storage)).toEqual(['ana', 'lin'])
    noteRecent(storage, 'lin', 'ana')
    expect(readRecent(storage)).toEqual(['lin', 'ana'])
    for (const id of ['a', 'b', 'c', 'd']) noteRecent(storage, id, 'lin')
    // Se guardan ocho, los que enseña la guía («Últimos con los que jugaste»).
    expect(readRecent(storage)).toEqual(['d', 'lin', 'c', 'b', 'a', 'ana'])
    for (const id of ['e', 'f', 'g']) noteRecent(storage, id, 'lin')
    expect(readRecent(storage)).toEqual(['g', 'lin', 'f', 'e', 'd', 'c', 'b', 'a'])
  })

  it('en «Recientes» solo caben tres, y no cuenta el equipo con el que se jugó', () => {
    const all = {
      v: 1 as const,
      active: 'lin',
      list: ['Lin', 'Ana', 'Zoe', 'Uma', 'Kiwi'].map((n) => one(n)),
    }
    expect(names(characterGroups(all, ['*Dakal', 'lin', 'zoe', 'uma']))[0]).toEqual([
      'recent',
      ['Lin', 'Zoe', 'Uma'],
    ])
  })

  it('lo que no tiene forma se lee como nada, y un almacén que lanza no rompe', () => {
    expect(readRecent(memory({ [RECENT_CHARACTERS_KEY]: '{' }))).toEqual([])
    expect(readRecent(memory({ [RECENT_CHARACTERS_KEY]: '{"a":1}' }))).toEqual([])
    expect(readRecent(memory({ [RECENT_CHARACTERS_KEY]: '["ana",3]' }))).toEqual(['ana'])
    const broken = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('lleno')
      },
    }
    expect(() => noteRecent(broken, 'ana', 'lin')).not.toThrow()
  })
})

it('la lista se pliega por servidor desde diecisiete, repartidos en varios', () => {
  const many = (length: number, servers: number) => ({
    v: 1 as const,
    active: 'n0',
    list: Array.from({ length }, (_, i) => one(`N${i}`, `S${i % servers}`)),
  })
  expect(foldsByServer(many(16, 2))).toBe(false)
  expect(foldsByServer(many(17, 2))).toBe(true)
  expect(foldsByServer(many(40, 1))).toBe(false)
})
