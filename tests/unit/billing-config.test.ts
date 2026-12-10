import { describe, expect, it } from 'vitest'

import { getBilling } from '@/lib/billing'

const polarEnv = {
  BILLING_PROVIDER: 'polar',
  POLAR_ACCESS_TOKEN: 'polar_token',
  POLAR_WEBHOOK_SECRET: 'whsec_c2VjcmV0',
}
const paddleEnv = {
  BILLING_PROVIDER: 'paddle',
  PADDLE_API_KEY: 'paddle_key',
  PADDLE_WEBHOOK_SECRET: 'pdl_secret',
}

describe('getBilling', () => {
  it('sin BILLING_PROVIDER el cobro está apagado y no lanza', () => {
    expect(getBilling({})).toEqual({ state: 'off' })
    expect(getBilling({ BILLING_PROVIDER: '  ' })).toEqual({ state: 'off' })
  })

  it('un proveedor desconocido se dice claro en vez de lanzar', () => {
    const result = getBilling({ BILLING_PROVIDER: 'stripe' })
    expect(result).toMatchObject({ state: 'invalid' })
  })

  it('elige Polar por el entorno', () => {
    const result = getBilling(polarEnv)
    expect(result.state).toBe('ready')
    if (result.state === 'ready') expect(result.adapter.provider).toBe('polar')
  })

  it('elige Paddle por el entorno, sin importar mayúsculas', () => {
    const result = getBilling({ ...paddleEnv, BILLING_PROVIDER: ' Paddle ' })
    expect(result.state).toBe('ready')
    if (result.state === 'ready') expect(result.adapter.provider).toBe('paddle')
  })

  it('con el proveedor elegido pero sin sus secretos nombra qué falta, sin valores', () => {
    expect(getBilling({ BILLING_PROVIDER: 'polar' })).toEqual({
      state: 'misconfigured',
      provider: 'polar',
      missing: ['POLAR_ACCESS_TOKEN', 'POLAR_WEBHOOK_SECRET'],
    })
    expect(getBilling({ BILLING_PROVIDER: 'paddle', PADDLE_API_KEY: 'k' })).toEqual({
      state: 'misconfigured',
      provider: 'paddle',
      missing: ['PADDLE_WEBHOOK_SECRET'],
    })
  })
})
