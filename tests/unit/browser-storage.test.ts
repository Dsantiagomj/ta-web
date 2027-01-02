// @vitest-environment happy-dom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as boardKeys from '@/lib/browser-storage/board-keys'
import * as dofusKeys from '@/lib/browser-storage/dofus-keys'
import * as keys from '@/lib/browser-storage/keys'
import * as newsKeys from '@/lib/browser-storage/news-keys'
import {
  jsonText,
  localStore,
  readKey,
  readText,
  removeKey,
  safeStorage,
  sessionStore,
  storedKeys,
  writeKey,
  writeText,
  type StoredKey,
} from '@/lib/browser-storage/storage'

// SA-43. La única puerta al almacenamiento del navegador: nada lanza y quien escribe sabe si
// se guardó. Los nombres y los formatos los fija browser-storage-keys.test.tsx.

const failing = (name: string) => () => {
  throw new DOMException('no', name)
}
/** Como el navegador con el almacenamiento bloqueado: mirarlo ya lanza. */
const block = (name: 'localStorage' | 'sessionStorage') =>
  vi.spyOn(window, name, 'get').mockImplementation(failing('SecurityError'))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => vi.restoreAllMocks())

describe('leer', () => {
  it('distingue lo que no está de lo que no se pudo leer', () => {
    localStorage.setItem('a', '1')
    expect(readText(localStorage, 'a')).toBe('1')
    expect(readText(localStorage, 'b')).toBeNull()
    expect(readText({ getItem: failing('SecurityError') }, 'a')).toBeUndefined()
    expect(readText(null, 'a')).toBeUndefined()
  })

  it('bloqueado, no hay almacén, ni claves, ni nada guardado', () => {
    block('localStorage')
    block('sessionStorage')
    expect(localStore()).toBeNull()
    expect(sessionStore()).toBeNull()
    expect(storedKeys(localStore())).toEqual([])
    expect(safeStorage.getItem('a')).toBeNull()
  })

  it('los nombres de todo lo guardado', () => {
    localStorage.setItem('a', '1')
    localStorage.setItem('b', '2')
    expect(storedKeys(localStore()).sort()).toEqual(['a', 'b'])
  })
})

describe('escribir', () => {
  it('dice si se guardó, si no cabe o si el navegador no deja', () => {
    expect(writeText(localStorage, 'a', '1')).toBe('ok')
    expect(writeText({ setItem: failing('QuotaExceededError') }, 'a', '1')).toBe('quota')
    expect(writeText({ setItem: failing('NS_ERROR_DOM_QUOTA_REACHED') }, 'a', '1')).toBe('quota')
    expect(writeText({ setItem: failing('SecurityError') }, 'a', '1')).toBe('unavailable')
    expect(writeText(null, 'a', '1')).toBe('unavailable')
  })

  it('por safeStorage también: bloqueado no lanza, lo dice', () => {
    expect(writeText(safeStorage, 'a', '1')).toBe('ok')
    expect(localStorage.getItem('a')).toBe('1')
    block('localStorage')
    expect(writeText(safeStorage, 'a', '2')).toBe('unavailable')
  })

  it('borrar dice si se pudo', () => {
    localStorage.setItem('a', '1')
    expect(removeKey(localStorage, 'a')).toBe(true)
    expect(localStorage.getItem('a')).toBeNull()
    expect(removeKey({ removeItem: failing('SecurityError') }, 'a')).toBe(false)
    expect(removeKey(null, 'a')).toBe(false)
  })
})

describe('una clave con su formato', () => {
  const list: StoredKey<string[]> = {
    name: 'lista',
    parse: jsonText((raw) => (Array.isArray(raw) ? raw.map(String) : [])),
    text: JSON.stringify,
  }

  it('escribe y lee lo mismo; lo roto y lo que falta valen como vacío', () => {
    expect(writeKey(localStorage, list, ['a'])).toBe('ok')
    expect(readKey(localStorage, list)).toEqual(['a'])
    localStorage.setItem('lista', '{roto')
    expect(readKey(localStorage, list)).toEqual([])
    localStorage.removeItem('lista')
    expect(readKey(localStorage, list)).toEqual([])
    expect(readKey(null, list)).toEqual([])
  })
})

describe('fuera de src/lib/browser-storage', () => {
  /**
   * Los únicos que lo tocan: textos que corren en línea antes que ningún módulo, y no pueden
   * importar nada. mode-script.ts, en el <head>; early-settings.ts, antes de la checklist;
   * seen-script.ts, en la cabecera y en /novedades; travel-script.ts y way-script.ts, en las páginas
   * de los Dofus y las misiones.
   */
  const ALLOWED = [
    'src/lib/theme/mode-script.ts',
    'src/components/checklist/early-settings.ts',
    'src/components/news/seen-script.ts',
    'src/lib/dofus-guides/travel-script.ts',
    'src/lib/dofus-guides/way-script.ts',
  ]
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .map((file) => join('src', file))
    .filter((file) => /\.tsx?$/.test(file) && !file.startsWith('src/lib/browser-storage/'))
  /** El código sin comentarios: explicar localStorage sí se puede. */
  const code = (file: string) =>
    readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')

  it('nadie toca localStorage ni sessionStorage', () => {
    const touching = files.filter((file) => /\b(local|session)Storage\b(?!`)/.test(code(file)))
    expect(touching.sort()).toEqual([...ALLOWED].sort())
  })

  it('nadie escribe a mano el nombre de una clave', () => {
    const names = Object.values({ ...keys, ...boardKeys, ...dofusKeys, ...newsKeys }).filter(
      (value) => typeof value === 'string',
    )
    const written = files.filter((file) => {
      const text = code(file)
      return names.some((name) => text.includes(`'${name}'`) || text.includes(`"${name}"`))
    })
    // El nombre de la ventana (open-window.ts) y el del candado (sync.ts) no son de ninguna clave;
    // las políticas de cookies y privacidad los enumeran para el lector.
    expect(written.sort()).toEqual([
      'src/components/game/overlay/open-window.ts',
      'src/lib/legal-texts/almanax-row.ts',
      'src/lib/legal-texts/almanax.ts',
      'src/lib/legal-texts/board.ts',
      'src/lib/legal-texts/checklist-settings-row.ts',
      'src/lib/legal-texts/checklist-settings.ts',
      'src/lib/legal-texts/content.ts',
      'src/lib/legal-texts/dofus-way.ts',
      'src/lib/legal-texts/games.ts',
      'src/lib/legal-texts/news-seen.ts',
      'src/lib/legal-texts/shared-until.ts',
      'src/lib/legal-texts/trades.ts',
      'src/lib/progress-sync/sync.ts',
    ])
  })
})
