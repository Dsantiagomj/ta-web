import { describe, expect, it } from 'vitest'

import { describeDevice, deviceKind } from '@/components/members/privacidad/device'

const UNKNOWN = 'Dispositivo desconocido'

describe('describeDevice', () => {
  it.each([
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      'Safari en iPhone',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Chrome en Windows',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0',
      'Edge en Windows',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0', 'Firefox en Linux'],
    [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
      'Chrome en Android',
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      'Safari en Mac',
    ],
  ])('%s', (agent, expected) => {
    expect(describeDevice(agent, UNKNOWN)).toBe(expected)
  })

  it('sin user agent o con uno que no reconoce, no inventa', () => {
    expect(describeDevice(null, UNKNOWN)).toBe(UNKNOWN)
    expect(describeDevice('', UNKNOWN)).toBe(UNKNOWN)
    expect(describeDevice('curl/8.4.0', UNKNOWN)).toBe(UNKNOWN)
  })
})

describe('deviceKind', () => {
  it('un teléfono o una tableta llevan el icono de móvil; lo demás, el de ordenador', () => {
    expect(
      deviceKind(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('phone')
    expect(
      deviceKind(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
      ),
    ).toBe('phone')
    expect(deviceKind('Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X)')).toBe('phone')
    expect(
      deviceKind(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      ),
    ).toBe('desktop')
    expect(deviceKind(null)).toBe('desktop')
  })
})
