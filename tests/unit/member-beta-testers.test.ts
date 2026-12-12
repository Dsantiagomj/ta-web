import { afterEach, describe, expect, it, vi } from 'vitest'

import { betaTestersFrom, invalidateBetaTesters } from '@/lib/members/beta-testers'

// La lista de la beta que Torre edita en el panel («Testers de la beta»). El servidor la lee
// en cada entrada, registro, sesión y correo, así que se guarda un rato en memoria; guardar o
// borrar en el panel la invalida. Si la base falla, nadie de esa lista pasa (falla cerrada).
afterEach(() => vi.useRealTimers())

describe('betaTestersFrom', () => {
  it('devuelve los correos sin espacios ni mayúsculas', async () => {
    const testers = betaTestersFrom(async () => [' Torre@Ejemplo.test ', 'dani@ejemplo.test'])
    expect(await testers()).toEqual(['torre@ejemplo.test', 'dani@ejemplo.test'])
  })

  it('lee la base una vez y la guarda 30 segundos', async () => {
    vi.useFakeTimers()
    const read = vi.fn(async () => ['a@ejemplo.test'])
    const testers = betaTestersFrom(read)
    await testers()
    await testers()
    expect(read).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(30_001)
    await testers()
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('guardar o borrar en el panel la invalida: la siguiente lectura va a la base', async () => {
    let list = ['a@ejemplo.test']
    const testers = betaTestersFrom(async () => list)
    expect(await testers()).toEqual(['a@ejemplo.test'])
    list = []
    invalidateBetaTesters()
    expect(await testers()).toEqual([])
  })

  it('tras un cambio no guarda nada unos segundos: el panel guarda dentro de una transacción y una lectura antes de que se confirme vería la lista vieja', async () => {
    vi.useFakeTimers()
    let list = ['a@ejemplo.test']
    const read = vi.fn(async () => list)
    const testers = betaTestersFrom(read)
    invalidateBetaTesters()
    // Una lectura antes de confirmar: aún la lista vieja, pero no se queda guardada.
    expect(await testers()).toEqual(['a@ejemplo.test'])
    list = []
    expect(await testers()).toEqual([])
    vi.advanceTimersByTime(5_001)
    await testers()
    await testers()
    expect(read).toHaveBeenCalledTimes(3)
  })

  it('si la base falla no deja pasar a nadie de esta lista y lo intenta otra vez la próxima', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const read = vi
      .fn<() => Promise<string[]>>()
      .mockRejectedValueOnce(new Error('caída'))
      .mockResolvedValueOnce(['a@ejemplo.test'])
    const testers = betaTestersFrom(read)
    expect(await testers()).toEqual([])
    expect(await testers()).toEqual(['a@ejemplo.test'])
    expect(error).toHaveBeenCalledTimes(1)
    error.mockRestore()
  })
})
