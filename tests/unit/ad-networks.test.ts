import { describe, expect, it } from 'vitest'

import {
  ADSENSE_PUBLISHER,
  ADSENSE_SCRIPT,
  DEFAULT_NETWORKS,
  FLOWER_ADS_SCRIPT,
  adsTxt,
  liveNetworks,
  parseAdScript,
  resolveAds,
} from '@/lib/ads/networks'

describe('parseAdScript', () => {
  it('una dirección https vale tal cual', () => {
    expect(parseAdScript(' https://cdn.example/tag.js?id=1 ')).toEqual({
      src: 'https://cdn.example/tag.js?id=1',
      crossOrigin: false,
    })
  })

  it('de la etiqueta de AdSense toma la dirección y el crossorigin', () => {
    const tag = `<script async src="${ADSENSE_SCRIPT}"
     crossorigin="anonymous"></script>`
    expect(parseAdScript(tag)).toEqual({ src: ADSENSE_SCRIPT, crossOrigin: true })
  })

  it('la de flower-ads, sin crossorigin y con comillas simples o sin comillas', () => {
    expect(
      parseAdScript(`<script type="text/javascript" src='${FLOWER_ADS_SCRIPT}' async></script>`),
    ).toEqual({ src: FLOWER_ADS_SCRIPT, crossOrigin: false })
    expect(parseAdScript(`<SCRIPT src=${FLOWER_ADS_SCRIPT}></SCRIPT>`)).toEqual({
      src: FLOWER_ADS_SCRIPT,
      crossOrigin: false,
    })
  })

  it('crossorigin sin valor cuenta como anonymous; &amp; vuelve a ser &', () => {
    expect(
      parseAdScript('<script src="https://a.example/x.js?a=1&amp;b=2" crossorigin></script>'),
    ).toEqual({ src: 'https://a.example/x.js?a=1&b=2', crossOrigin: true })
  })

  it('un «src=» dentro del valor de otro atributo no cuenta: vale el src de verdad', () => {
    expect(
      parseAdScript(
        '<script data-x=" src=https://evil.example/e.js" src="https://good.example/g.js"></script>',
      ),
    ).toEqual({ src: 'https://good.example/g.js', crossOrigin: false })
    expect(
      parseAdScript(`<script title='crossorigin' src="https://good.example/g.js"></script>`),
    ).toEqual({ src: 'https://good.example/g.js', crossOrigin: false })
  })

  it('data-src no es src', () => {
    expect(parseAdScript('<script data-src="https://a.example/x.js"></script>')).toEqual({
      problem: 'tag',
    })
  })

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['<script>alert(1)</script>', 'tag'],
    ['<script src="https://a.example/x.js">alert(1)</script>', 'tag'],
    [
      '<script src="https://a.example/x.js"></script><script src="https://b.example/y.js"></script>',
      'tag',
    ],
    ['<img src="https://a.example/x.png">', 'tag'],
    ['<script src="https://a.example/x.js" crossorigin="use-credentials"></script>', 'crossorigin'],
    ['cdn.example/tag.js', 'url'],
    ['http://cdn.example/tag.js', 'https'],
    ['javascript:alert(1)', 'https'],
    ['data:text/javascript,alert(1)', 'https'],
    ['<script src="http://cdn.example/tag.js"></script>', 'https'],
    ['https://user:pass@cdn.example/tag.js', 'credentials'],
  ])('%j no vale (%s)', (input, problem) => {
    expect(parseAdScript(input)).toEqual({ problem })
  })
})

describe('resolveAds', () => {
  it('sin guardar nunca, las redes de siempre: AdSense primero y flower-ads tras el consentimiento', () => {
    const settings = resolveAds(undefined)
    expect(settings.enabled).toBe(true)
    expect(settings.networks).toEqual([
      expect.objectContaining({ src: ADSENSE_SCRIPT, crossOrigin: true, waitsForConsent: false }),
      expect.objectContaining({
        src: FLOWER_ADS_SCRIPT,
        crossOrigin: false,
        waitsForConsent: true,
      }),
    ])
    expect(resolveAds({ enabled: true }).networks).toHaveLength(DEFAULT_NETWORKS.length)
  })

  it('guardado sin redes, ninguna', () => {
    expect(resolveAds({ enabled: true, networks: [] }).networks).toEqual([])
  })

  it('solo las activas con un script que vale, en el orden del panel', () => {
    const settings = resolveAds({
      enabled: true,
      networks: [
        { name: 'Apagada', active: false, script: 'https://off.example/x.js' },
        { name: 'Rota', active: true, script: 'http://broken.example/x.js' },
        { name: ' Nueva ', active: true, script: 'https://new.example/x.js', adsTxt: 'a, b' },
        { name: 'Con CORS', active: true, script: 'https://cors.example/x.js', crossOrigin: true },
      ],
    })
    expect(settings.networks).toEqual([
      {
        name: 'Nueva',
        src: 'https://new.example/x.js',
        crossOrigin: false,
        waitsForConsent: false,
        adsTxt: 'a, b',
      },
      {
        name: 'Con CORS',
        src: 'https://cors.example/x.js',
        crossOrigin: true,
        waitsForConsent: false,
        adsTxt: '',
      },
    ])
  })

  it('con el interruptor apagado no carga ninguna, pero las redes siguen ahí para ads.txt', () => {
    const settings = resolveAds({ enabled: false })
    expect(liveNetworks(settings)).toEqual([])
    expect(settings.networks).toHaveLength(DEFAULT_NETWORKS.length)
    expect(liveNetworks(resolveAds({}))).toHaveLength(DEFAULT_NETWORKS.length)
  })
})

describe('adsTxt', () => {
  it('sin guardar nunca, declara la cuenta de AdSense de su script como vendedor directo', () => {
    const file = adsTxt(resolveAds(undefined))
    expect(file).toContain(`\ngoogle.com, ${ADSENSE_PUBLISHER}, DIRECT, f08c47fec0942fa0\n`)
    expect(ADSENSE_SCRIPT).toContain(`client=ca-${ADSENSE_PUBLISHER}`)
    expect(file.startsWith('#')).toBe(true)
  })

  it('junta las líneas de las redes activas, sin vacías ni repetidas', () => {
    const file = adsTxt(
      resolveAds({
        networks: [
          {
            active: true,
            script: 'https://a.example/a.js',
            adsTxt: 'a.com, 1, DIRECT\r\n\n  b.com, 2, RESELLER ',
          },
          { active: true, script: 'https://b.example/b.js', adsTxt: 'a.com, 1, DIRECT' },
          { active: false, script: 'https://c.example/c.js', adsTxt: 'c.com, 3, DIRECT' },
        ],
      }),
    )
    expect(file.split('\n').slice(1)).toEqual(['a.com, 1, DIRECT', 'b.com, 2, RESELLER', ''])
  })
})
