import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { ADSENSE_SCRIPT, DEFAULT_NETWORKS, FLOWER_ADS_SCRIPT, resolveAds } from '@/lib/ads/networks'
import type { User } from '@/payload-types'

import { createPanelUser, startPayload } from './payload'

// «Publicidad»: solo los administradores la leen y la cambian (el script de una red corre en
// toda la web); sin guardar nunca, la web carga AdSense y flower-ads; la etiqueta <script>
// pegada se guarda como su dirección.

let payload: Payload
let admin: User
let editor: User

beforeAll(async () => {
  payload = await startPayload()
  admin = await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
})

const read = (user?: User) =>
  payload.findGlobal({ slug: 'ads', depth: 0, overrideAccess: false, ...(user && { user }) })

describe('«Publicidad»', () => {
  it('sin guardar nunca, la web carga las redes de siempre', async () => {
    const stored = await payload.findGlobal({ slug: 'ads', depth: 0, overrideAccess: true })
    expect(stored.enabled).toBe(true)
    const { networks } = resolveAds(stored)
    expect(networks.map((network) => network.src)).toEqual([ADSENSE_SCRIPT, FLOWER_ADS_SCRIPT])
    expect(networks.map((network) => network.waitsForConsent)).toEqual([false, true])
  })

  it('un visitante y una cuenta de editor ni la leen ni la cambian', async () => {
    for (const user of [undefined, editor]) {
      await expect(read(user)).rejects.toThrow()
      await expect(
        payload.updateGlobal({
          slug: 'ads',
          data: { enabled: false },
          overrideAccess: false,
          ...(user && { user }),
        }),
      ).rejects.toThrow()
    }
  })

  it('un administrador añade una red pegando su etiqueta: se guarda la dirección y el crossorigin', async () => {
    const saved = await payload.updateGlobal({
      slug: 'ads',
      data: {
        enabled: true,
        networks: [
          ...DEFAULT_NETWORKS,
          {
            name: 'Nueva',
            active: true,
            script:
              '<script async src="https://new.example/tag.js" crossorigin="anonymous"></script>',
            crossOrigin: false,
            waitsForConsent: true,
            adsTxt: 'new.example, 42, DIRECT',
          },
        ],
      },
      user: admin,
      overrideAccess: false,
    })
    const added = saved.networks?.at(-1)
    expect(added).toMatchObject({ script: 'https://new.example/tag.js', crossOrigin: true })
    expect((await read(admin)).networks).toHaveLength(DEFAULT_NETWORKS.length + 1)
  })

  it('un script que no es https no se guarda', async () => {
    await expect(
      payload.updateGlobal({
        slug: 'ads',
        data: { networks: [{ name: 'Mala', active: true, script: 'http://bad.example/x.js' }] },
        user: admin,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('guardada sin redes, la web no carga ninguna', async () => {
    const saved = await payload.updateGlobal({
      slug: 'ads',
      data: { networks: [] },
      user: admin,
      overrideAccess: false,
    })
    expect(resolveAds(saved).networks).toEqual([])
    const stored = await payload.findGlobal({ slug: 'ads', depth: 0, overrideAccess: true })
    expect(resolveAds(stored).networks).toEqual([])
  })
})
