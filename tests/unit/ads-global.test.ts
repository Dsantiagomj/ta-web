import type { Field } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))

import { Ads } from '@/globals/Ads'
import { ADS_TAG } from '@/lib/ads/cache'
import { ADSENSE_SCRIPT, DEFAULT_NETWORKS } from '@/lib/ads/networks'
import { adsStrings } from '@/lib/ads/strings'

afterEach(() => revalidateTag.mockReset())

type Named = Field & { name: string }

/** Los campos con nombre de una lista, las filas incluidas. */
function named(fields: Field[]): Named[] {
  return fields.flatMap((field): Named[] => {
    if (field.type === 'row') return named(field.fields)
    return 'name' in field ? [field as Named] : []
  })
}

const networks = Ads.fields.find(
  (field) => 'name' in field && field.name === 'networks',
) as Field & {
  type: 'array'
  fields: Field[]
  defaultValue: unknown
}
const networkField = (name: string) => named(networks.fields).find((field) => field.name === name)!

const user = (role: string) => ({ req: { user: { role } } }) as never
const anonymous = { req: { user: null } } as never

describe('el global «Publicidad»', () => {
  it('solo lo leen y lo guardan los administradores: el script de una red corre en toda la web', () => {
    const { read, update } = Ads.access!
    for (const access of [read!, update!]) {
      expect(access(user('admin'))).toBe(true)
      expect(access(user('editor'))).toBe(false)
      expect(access(anonymous)).toBe(false)
    }
  })

  it('va en Ajustes y empieza con AdSense y flower-ads', () => {
    expect(Ads.slug).toBe('ads')
    expect(Ads.label).toBe('Publicidad')
    expect(Ads.admin?.group).toBe('Ajustes')
    expect(networks.defaultValue).toEqual(DEFAULT_NETWORKS)
  })

  it('una red nueva espera al consentimiento salvo que Torre diga otra cosa', () => {
    expect(networkField('waitsForConsent')).toMatchObject({ defaultValue: true })
    expect(networkField('active')).toMatchObject({ defaultValue: true })
  })

  it('al guardar caduca la caché de los anuncios y de ads.txt', () => {
    const doc = { enabled: true }
    const hook = Ads.hooks!.afterChange![0]!
    expect(hook({ doc } as never)).toBe(doc)
    expect(revalidateTag).toHaveBeenCalledWith(ADS_TAG, { expire: 0 })
  })

  describe('el script', () => {
    const field = networkField('script') as Field & {
      validate: (value: string) => true | string
      hooks: { beforeValidate: ((args: unknown) => unknown)[] }
    }
    const fromTag = (value: unknown, siblingData: Record<string, unknown> = {}) =>
      field.hooks.beforeValidate[0]!({ value, siblingData })

    it('de la etiqueta pegada guarda la dirección y marca crossorigin', () => {
      const sibling: Record<string, unknown> = { crossOrigin: false }
      expect(
        fromTag(`<script async src="${ADSENSE_SCRIPT}" crossorigin="anonymous"></script>`, sibling),
      ).toBe(ADSENSE_SCRIPT)
      expect(sibling.crossOrigin).toBe(true)
    })

    it('una dirección, o algo que no entiende, se queda como está', () => {
      const sibling: Record<string, unknown> = { crossOrigin: false }
      expect(fromTag('https://a.example/x.js', sibling)).toBe('https://a.example/x.js')
      expect(fromTag('<script>alert(1)</script>', sibling)).toBe('<script>alert(1)</script>')
      expect(sibling.crossOrigin).toBe(false)
    })

    it('valida con un mensaje para Torre, con la misma regla en el navegador', () => {
      expect(field.validate('https://a.example/x.js')).toBe(true)
      expect(field.validate('http://a.example/x.js')).toBe(adsStrings.script.problems.https)
      expect(field.validate('<script>alert(1)</script>')).toBe(adsStrings.script.problems.tag)
      expect(field).toMatchObject({
        admin: { components: { Field: '/components/admin/ValidatedTextField#AdScriptField' } },
      })
    })
  })

  it('el panel de la red tiene que ser https, o nada, también en el navegador', () => {
    expect(networkField('dashboard')).toMatchObject({
      admin: {
        components: {
          Field: '/components/admin/ValidatedTextField#AdDashboardField',
          Description: '/components/admin/AdDashboardLink#AdDashboardLink',
        },
      },
    })
    const validate = (
      networkField('dashboard') as unknown as {
        validate: (value: string | null) => true | string
      }
    ).validate
    expect(validate('')).toBe(true)
    expect(validate(null)).toBe(true)
    expect(validate('https://adsense.google.com/')).toBe(true)
    expect(validate('javascript:alert(1)')).toBe(adsStrings.dashboard.invalid)
    expect(validate('adsense')).toBe(adsStrings.dashboard.invalid)
  })
})
