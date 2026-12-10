import { beforeEach, describe, expect, it, vi } from 'vitest'

// getMemberAuth guarda una sola instancia por proceso. Si crearla falla (Payload o la base no
// arrancan), no se queda guardado el fallo: la siguiente petición lo vuelve a intentar.
const getPayload = vi.fn()

vi.mock('payload', () => ({ getPayload: () => getPayload() }))
vi.mock('@payload-config', () => ({ default: {} }))

beforeEach(() => {
  getPayload.mockReset()
  delete (globalThis as { __taMemberAuth?: unknown }).__taMemberAuth
})

describe('getMemberAuth', () => {
  it('tras un fallo al arrancar, la siguiente llamada lo vuelve a intentar', async () => {
    const { getMemberAuth } = await import('@/lib/members/auth')
    getPayload.mockRejectedValueOnce(new Error('la base no responde'))
    getPayload.mockResolvedValueOnce({ db: { drizzle: {} } })

    await expect(getMemberAuth()).rejects.toThrow('la base no responde')
    const auth = await getMemberAuth()

    expect(typeof auth.handler).toBe('function')
    expect(getPayload).toHaveBeenCalledTimes(2)
  })

  it('cuando arranca bien, todas las llamadas comparten la misma instancia', async () => {
    const { getMemberAuth } = await import('@/lib/members/auth')
    getPayload.mockResolvedValue({ db: { drizzle: {} } })

    const [first, second] = await Promise.all([getMemberAuth(), getMemberAuth()])

    expect(first).toBe(second)
    expect(getPayload).toHaveBeenCalledTimes(1)
  })
})
