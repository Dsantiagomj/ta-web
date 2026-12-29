import { describe, expect, it } from 'vitest'

import type { Characters } from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import { pickedTeam, playsAsTeam, teamKey } from '@/lib/checklists/progress/team-pick'

// Con quién se juega en una guía: un personaje o todo el equipo del servidor del activo.

const one = (id: string, server: string | null) => ({
  id,
  name: id,
  server,
  head: null,
  readOnly: false,
})
const characters = (active: string): Characters => ({
  v: 1,
  active,
  list: [
    one('lin', 'Tal Kasha'),
    one('kairo', 'Tal Kasha'),
    one('hugo', 'Draconiros'),
    one('vera', 'Draconiros'),
    one('solo', 'Brial'),
    one('viejo', null),
    one('viejo2', null),
  ],
})
function memory() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

describe('el equipo con el que se juega', () => {
  it('solo en un servidor multicuenta y con dos o más personajes en él', () => {
    const { list } = characters('lin')
    expect(playsAsTeam(list, 'Tal Kasha')).toBe(true)
    // Monocuenta: el juego no deja conectar dos a la vez.
    expect(playsAsTeam(list, 'Draconiros')).toBe(false)
    expect(playsAsTeam(list, 'Brial')).toBe(false)
    expect(playsAsTeam(list, null)).toBe(false)
  })

  it('se recuerda hasta que se elige a otro, aquí o en el menú de la cuenta', () => {
    const storage = memory()
    expect(pickedTeam(storage, characters('lin'))).toBeNull()
    noteRecent(storage, teamKey('Tal Kasha'), 'lin')
    expect(pickedTeam(storage, characters('lin'))).toBe('Tal Kasha')
    // El equipo es el del servidor del activo: con el de otro, no cuenta.
    expect(pickedTeam(storage, characters('hugo'))).toBeNull()
    // Elegir a uno del mismo servidor es jugar con él, y al volver no regresa el equipo solo.
    noteRecent(storage, 'kairo', 'lin')
    expect(pickedTeam(storage, characters('kairo'))).toBeNull()
    noteRecent(storage, 'lin', 'kairo')
    expect(pickedTeam(storage, characters('lin'))).toBeNull()
  })

  it('un equipo que ya no lo es (o algo roto) se lee como nada', () => {
    const storage = memory()
    noteRecent(storage, teamKey('Brial'), 'solo')
    expect(pickedTeam(storage, characters('solo'))).toBeNull()
    storage.setItem('ta-web:recent-characters', '{')
    expect(pickedTeam(storage, characters('lin'))).toBeNull()
  })
})
