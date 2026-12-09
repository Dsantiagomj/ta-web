import { describe, expect, it } from 'vitest'

import {
  NOTICE_CLOSED_KEY,
  noticeClosedStyle,
  resolveNotice,
  validateNoticeEnd,
  validateNoticeUrl,
  visibleNotice,
} from '@/lib/site-copy/notice'

const fuente = {
  active: true,
  text: '¡Ya están disponibles las misiones de La Fuente!',
  url: '/la-fuente',
  label: 'Ver misiones',
  startsAt: '2026-12-10T00:00:00.000Z',
  endsAt: '2026-12-17T00:00:00.000Z',
}

const at = (iso: string) => new Date(iso)

describe('el aviso de la portada', () => {
  it('sale con su texto y su enlace mientras está activo y dentro de sus fechas', () => {
    const notice = visibleNotice(resolveNotice(fuente), at('2026-12-12T12:00:00.000Z'))
    expect(notice).toMatchObject({
      text: '¡Ya están disponibles las misiones de La Fuente!',
      link: { url: '/la-fuente', label: 'Ver misiones' },
      endsAt: '2026-12-17T00:00:00.000Z',
    })
    expect(notice!.id).toMatch(/^[a-z0-9]+$/)
  })

  it('no sale antes de empezar, al terminar ni desactivado', () => {
    const notice = resolveNotice(fuente)
    expect(visibleNotice(notice, at('2026-12-09T23:59:59.000Z'))).toBeNull()
    expect(visibleNotice(notice, at('2026-12-17T00:00:00.000Z'))).toBeNull()
    expect(visibleNotice(resolveNotice({ ...fuente, active: false }), at('2026-12-12'))).toBeNull()
  })

  it('sin fechas sale mientras esté activo', () => {
    const notice = resolveNotice({ ...fuente, startsAt: null, endsAt: undefined })
    expect(visibleNotice(notice, at('2030-01-01'))).toMatchObject({ endsAt: null })
  })

  it('sin texto no sale, aunque esté activo', () => {
    expect(visibleNotice(resolveNotice({ ...fuente, text: '  ' }), at('2026-12-12'))).toBeNull()
    expect(visibleNotice(resolveNotice(undefined), at('2026-12-12'))).toBeNull()
  })

  it('sin enlace es solo el texto; con enlace sin nombre pone «Ver más»', () => {
    const now = at('2026-12-12')
    expect(visibleNotice(resolveNotice({ ...fuente, url: '' }), now)!.link).toBeNull()
    expect(visibleNotice(resolveNotice({ ...fuente, label: '' }), now)!.link).toEqual({
      url: '/la-fuente',
      label: 'Ver más',
    })
  })

  it('un enlace que no es una ruta ni una dirección web no sale', () => {
    const now = at('2026-12-12')
    for (const url of ['javascript:alert(1)', '//otra.web', 'la-fuente']) {
      expect(visibleNotice(resolveNotice({ ...fuente, url }), now)!.link, url).toBeNull()
    }
  })

  it('otro texto es otro aviso: quien cerró el anterior ve el nuevo', () => {
    const now = at('2026-12-12')
    const first = visibleNotice(resolveNotice(fuente), now)!
    const same = visibleNotice(resolveNotice({ ...fuente, label: 'Ir' }), now)!
    const other = visibleNotice(resolveNotice({ ...fuente, text: 'Nuevas guías de Frigost' }), now)!
    expect(same.id).toBe(first.id)
    expect(other.id).not.toBe(first.id)
  })

  it('cerrado, lo esconde una regla para ese aviso, antes del primer pintado', () => {
    expect(NOTICE_CLOSED_KEY).toBe('ta-web:notice-closed')
    expect(noticeClosedStyle('abc123')).toBe(
      'html[data-notice-closed="abc123"] .ask-news{display:none}',
    )
  })
})

describe('los campos del aviso en el panel', () => {
  it('el enlace es una ruta de la web o una dirección completa', () => {
    expect(validateNoticeUrl('')).toBe(true)
    expect(validateNoticeUrl(null)).toBe(true)
    expect(validateNoticeUrl('/la-fuente')).toBe(true)
    expect(validateNoticeUrl('https://www.torrentearcano.com/la-fuente')).toBe(true)
    expect(validateNoticeUrl('la-fuente')).toBe(
      'Pega una ruta de la web, como /la-fuente, o la dirección completa, empezando por https://',
    )
    expect(validateNoticeUrl('//otra.web')).not.toBe(true)
    expect(validateNoticeUrl('javascript:alert(1)')).not.toBe(true)
  })

  it('el final va después del inicio', () => {
    const siblingData = { startsAt: '2026-12-10T00:00:00.000Z' }
    expect(validateNoticeEnd('2026-12-09T00:00:00.000Z', { siblingData })).toBe(
      'El final tiene que ir después del inicio.',
    )
    expect(validateNoticeEnd('2026-12-17T00:00:00.000Z', { siblingData })).toBe(true)
    expect(validateNoticeEnd(null, { siblingData })).toBe(true)
    expect(validateNoticeEnd('2026-12-09T00:00:00.000Z', { siblingData: {} })).toBe(true)
  })
})
