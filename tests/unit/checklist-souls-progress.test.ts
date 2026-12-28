import { describe, expect, it } from 'vitest'

import { parseBackup } from '@/lib/checklists/progress/backup'
import {
  migrateSouls,
  resetSouls,
  setSoul,
  setSoulCount,
  soulCount,
  soulsDone,
  soulsPct,
} from '@/lib/checklists/progress/souls'
import {
  backupFile,
  emptyGone,
  emptyProgress,
  parseProgress,
} from '@/lib/checklists/progress/store'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import type { SoulsIslandData } from '@/lib/checklists/souls'

// El progreso del Ocre: las almas que se tienen, en `souls` de ta-web:progress, por el ID de
// DofusDB de su monstruo. Lo antiguo de silvestre-checklist («cosecha:done», una lista de esos
// IDs) se trae una vez, sumando y sin borrar la clave antigua.

const data: SoulsIslandData = {
  checklistId: 9,
  slug: 'lista-ocre',
  version: '1',
  legacy: { prefix: 'cosecha:' },
  souls: [928, 147, 500, 501],
}
const NOW = 1_700_000_000_000

describe('el progreso guardado lleva las almas', () => {
  it('se leen y se guardan; lo que no se entiende se descarta', () => {
    const parsed = parseProgress(JSON.stringify({ v: 1, souls: { 928: NOW, x: 'no' } }))
    expect(parsed.souls).toEqual({ 928: NOW })
    expect(emptyProgress().souls).toEqual({})
  })

  it('una copia de seguridad las lleva; una de antes, sin ellas, sigue valiendo', () => {
    const p = { ...emptyProgress(), souls: { 928: NOW } }
    expect(parseBackup(JSON.stringify(backupFile(p, new Date(NOW))))?.souls).toEqual({ 928: NOW })
    const { souls: _souls, ...before } = p
    expect(parseBackup(JSON.stringify(backupFile(before as never, new Date(NOW))))?.souls).toEqual(
      {},
    )
  })
})

describe('marcar almas y el porcentaje', () => {
  it('marcar y desmarcar un alma; el porcentaje cuenta las de esta checklist, con un decimal', () => {
    let p = setSoul(emptyProgress(), 928, true, NOW)
    p = setSoul(p, 147, true, NOW)
    p = setSoul({ ...p, souls: { ...p.souls, 9999: NOW } }, 147, false, NOW)
    expect(p.souls).toEqual({ 928: NOW, 9999: NOW })
    expect(soulsDone(p, data)).toBe(1)
    expect(soulsPct(p, data)).toBe(25)
    expect(soulsPct(emptyProgress(), data)).toBe(0)
    expect(soulsPct({ ...emptyProgress(), souls: { 928: 1, 147: 1, 500: 1, 501: 1 } }, data)).toBe(
      100,
    )
    expect(
      soulsPct(setSoul(emptyProgress(), 928, true, NOW), { ...data, souls: [928, 1, 2] }),
    ).toBe(33.3)
  })

  it('reiniciar quita solo las almas de esta checklist', () => {
    const p = { ...emptyProgress(), souls: { 928: NOW, 9999: NOW }, owned: { 1: NOW } }
    // Lo que quita queda apuntado como borrado (gone): mezclar con una copia antigua no lo vuelve.
    expect(resetSouls(p, data, NOW + 1)).toEqual({
      ...p,
      souls: { 9999: NOW },
      gone: { ...emptyGone(), souls: { 928: NOW + 1 } },
    })
  })
})

describe('migrateSouls: «cosecha:done» de silvestre-checklist', () => {
  const keys = (done: string) => ({ 'cosecha:done': done, 'cosecha:ui': '{"by":"region"}' })
  const run = (stored: Record<string, string>, progress = emptyProgress()) =>
    migrateSouls(progress, {
      keys: Object.keys(stored),
      read: (key) => stored[key] ?? null,
      now: NOW,
    })

  it('trae todas las almas marcadas, una sola vez, sumando', () => {
    const p = run(keys('[928, 500, 7777, "x", 1.5, -3, 0]'), {
      ...emptyProgress(),
      souls: { 147: 1 },
    })
    // 7777 no es de la checklist hoy, pero se guarda: su monstruo puede importarse después y la
    // migración no vuelve a correr. Solo la cuenta lo que la checklist tiene.
    expect(p.souls).toEqual({ 147: 1, 928: NOW, 500: NOW, 7777: NOW })
    expect(soulsDone(p, data)).toBe(3)
    expect(p.migrated).toEqual({ cosecha: NOW })
    // Otra vez, nada: ya se migró.
    expect(run(keys('[501]'), p)).toBe(p)
  })

  it('sin la clave, o con algo que no se entiende, no toca nada', () => {
    const empty = emptyProgress()
    expect(run({}, empty)).toBe(empty)
    expect(run(keys('{"1":true}')).souls).toEqual({})
  })
})

describe('el contador de almas (soulCounts)', () => {
  const owned = (id: number, n: number, at = NOW) =>
    setSoulCount(setSoul(emptyProgress(), id, true, at), id, n, at)

  it('marcar sigue como antes: sin contador, cuenta como una', () => {
    const p = setSoul(emptyProgress(), 928, true, NOW)
    expect(p.souls).toEqual({ 928: NOW })
    expect(p.soulCounts).toBeUndefined()
    expect(soulCount(p, 928)).toBe(1)
    expect(soulCount(p, 147)).toBe(0)
  })

  it('con 2 o más guarda el contador y la hora de la alma; con 1 solo queda marcada', () => {
    const p = setSoulCount(emptyProgress(), 928, 3, NOW)
    expect(p.souls).toEqual({ 928: NOW })
    expect(p.soulCounts).toEqual({ 928: 3 })
    expect(soulCount(p, 928)).toBe(3)
    const one = setSoulCount(p, 928, 1, NOW + 1)
    expect(one.souls).toEqual({ 928: NOW + 1 })
    expect(one.soulCounts).toBeUndefined()
    expect(soulCount(one, 928)).toBe(1)
  })

  it('el contador se corta en 999 y los decimales no entran', () => {
    expect(soulCount(setSoulCount(emptyProgress(), 928, 5000, NOW), 928)).toBe(999)
    expect(soulCount(setSoulCount(emptyProgress(), 928, 4.7, NOW), 928)).toBe(4)
  })

  it('0 o menos es desmarcar: borra el contador y apunta la marca de borrado', () => {
    const p = setSoulCount(owned(928, 4), 928, 0, NOW + 5)
    expect(p.souls).toEqual({})
    expect(p.soulCounts).toBeUndefined()
    expect(p.gone?.souls).toEqual({ 928: NOW + 5 })
    expect(soulCount(p, 928)).toBe(0)
    expect(setSoulCount(owned(928, 4), 928, -2, NOW + 5).gone?.souls).toEqual({ 928: NOW + 5 })
  })

  it('desmarcar con setSoul borra el contador; marcar de nuevo deja una', () => {
    const off = setSoul(owned(928, 4), 928, false, NOW + 1)
    expect(off.soulCounts).toBeUndefined()
    expect(soulCount(setSoul(off, 928, true, NOW + 2), 928)).toBe(1)
  })

  it('cada cambio del contador renueva la hora para que gane al mezclar', () => {
    const p = setSoulCount(owned(928, 2), 928, 3, NOW + 9)
    expect(p.souls[928]).toBe(NOW + 9)
  })

  it('reiniciar quita también los contadores de esas almas y deja los de otras', () => {
    let p = owned(928, 3)
    p = setSoulCount(p, 9999, 5, NOW)
    const next = resetSouls(p, data, NOW + 1)
    expect(next.soulCounts).toEqual({ 9999: 5 })
    expect(next.souls).toEqual({ 9999: NOW })
    expect(resetSouls(owned(928, 3), data, NOW + 1).soulCounts).toBeUndefined()
  })

  it('se lee solo un contador entero de 2 a 999 de un alma marcada; lo antiguo se lee igual', () => {
    const parsed = parseProgress(
      JSON.stringify({
        v: 1,
        souls: { 1: NOW, 2: NOW, 3: NOW, 4: NOW, 5: NOW },
        soulCounts: { 1: 2, 2: 999, 3: 1, 4: 1000, 5: 2.5, 6: 3, 7: 'x' },
      }),
    )
    expect(parsed.soulCounts).toEqual({ 1: 2, 2: 999 })
    const old = parseProgress(JSON.stringify({ v: 1, souls: { 928: NOW } }))
    expect(old).toEqual(
      parseProgress(JSON.stringify({ v: 1, souls: { 928: NOW }, soulCounts: {} })),
    )
    expect(old.soulCounts).toBeUndefined()
  })

  it('una copia de seguridad lleva los contadores; con un contador que no vale se rechaza', () => {
    const p = owned(928, 3)
    expect(parseBackup(JSON.stringify(backupFile(p, new Date(NOW))))?.soulCounts).toEqual({
      928: 3,
    })
    const bad = { ...p, soulCounts: { 928: 3, 147: 4 } }
    expect(parseBackup(JSON.stringify(backupFile(bad, new Date(NOW))))).toBeNull()
    const text = JSON.stringify(backupFile(p, new Date(NOW))).replace(
      '"soulCounts":{"928":3}',
      '"soulCounts":[]',
    )
    expect(parseBackup(text)).toBeNull()
  })

  it('una cuenta vieja no revive un alma desmarcada después', () => {
    const counted = setSoulCount(emptyProgress(), 5, 4, 100)
    const unticked = setSoul(counted, 5, false, 200)
    const merged = mergeProgress(counted, unticked)
    expect(merged.souls['5']).toBeUndefined()
    expect(merged.soulCounts).toBeUndefined()
    expect(soulCount(mergeProgress(counted, setSoul(unticked, 5, true, 300)), 5)).toBe(1)
  })

  it('una copia antigua con almas borradas y sin soulCounts se lee igual', () => {
    const old = {
      ...emptyProgress(),
      souls: { '5': 10 },
      gone: { ...emptyGone(), souls: { '6': 12 } },
    }
    const back = parseBackup(JSON.stringify(backupFile(old as never, new Date(NOW))))
    expect(back?.souls).toEqual({ '5': 10 })
    expect(back?.gone?.souls).toEqual({ '6': 12 })
    expect(back?.soulCounts).toBeUndefined()
  })
})
