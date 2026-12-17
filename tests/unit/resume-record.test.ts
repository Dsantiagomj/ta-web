import { describe, expect, it } from 'vitest'

import {
  RESUME_KEY,
  readResume,
  sinceText,
  writeResume,
  type ResumeEntry,
} from '@/lib/resume/record'

// PREM-8: lo último que tocó cada personaje en este navegador.

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

const entry = (overrides: Partial<ResumeEntry> = {}): ResumeEntry => ({
  kind: 'checklist',
  path: '/checklist-nebuloso',
  title: 'Checklist del Dofus Nebuloso',
  n: 12,
  total: 26,
  step: 'Misión: Hablar con el dios Anutrof',
  at: 1_000,
  ...overrides,
})

describe('readResume y writeResume', () => {
  it('cada personaje tiene lo suyo; sin personaje también se guarda', () => {
    const storage = memory()
    writeResume(storage, 'lin', entry())
    writeResume(storage, 'kiwi', entry({ kind: 'guide', path: '/un-hierro-particular', n: 4 }))
    writeResume(storage, null, entry({ n: 2 }))
    expect(readResume(storage, 'lin')?.n).toBe(12)
    expect(readResume(storage, 'kiwi')?.path).toBe('/un-hierro-particular')
    expect(readResume(storage, null)?.n).toBe(2)
    expect(readResume(storage, 'otro')).toBeNull()
  })

  it('lo nuevo reemplaza lo anterior del mismo personaje', () => {
    const storage = memory()
    writeResume(storage, 'lin', entry())
    writeResume(storage, 'lin', entry({ n: 13, at: 2_000 }))
    expect(readResume(storage, 'lin')).toEqual(entry({ n: 13, at: 2_000 }))
  })

  it('lo roto, de otra versión o con un paso imposible cuenta como nada', () => {
    expect(readResume(memory({ [RESUME_KEY]: '{' }), 'lin')).toBeNull()
    expect(readResume(memory({ [RESUME_KEY]: '{"v":2,"by":{"lin":{}}}' }), 'lin')).toBeNull()
    const bad = JSON.stringify({ v: 1, by: { lin: { ...entry(), n: 30 } } })
    expect(readResume(memory({ [RESUME_KEY]: bad }), 'lin')).toBeNull()
    const external = JSON.stringify({ v: 1, by: { lin: { ...entry(), path: 'https://x.test/' } } })
    expect(readResume(memory({ [RESUME_KEY]: external }), 'lin')).toBeNull()
  })

  it('un navegador que no deja leer ni escribir no rompe nada', () => {
    const blocked = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('lleno')
      },
    }
    expect(readResume(blocked, 'lin')).toBeNull()
    expect(() => writeResume(blocked, 'lin', entry())).not.toThrow()
  })
})

describe('sinceText', () => {
  const now = Date.UTC(2026, 11, 17, 18)
  it('dice hace cuánto en palabras', () => {
    expect(sinceText(now - 20_000, now)).toBe('Hace un momento')
    expect(sinceText(now - 5 * 60_000, now)).toBe('Hace 5 minutos')
    expect(sinceText(now - 2 * 3_600_000, now)).toBe('Hace 2 horas')
    expect(sinceText(now - 26 * 3_600_000, now)).toBe('Ayer')
    expect(sinceText(now - 3 * 86_400_000, now)).toBe('Hace 3 días')
    expect(sinceText(now - 15 * 86_400_000, now)).toBe('Hace 2 semanas')
    expect(sinceText(now + 60_000, now)).toBe('Hace un momento')
  })
})
