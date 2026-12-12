import { describe, expect, it } from 'vitest'

import {
  counterLabel,
  errorMessage,
  menuOptions,
  relativeTime,
  reportQuote,
} from '@/components/game/comments/logic'
import { EDIT_WINDOW_MS } from '@/lib/comments/rules'
import type { PublicComment as ServerComment } from '@/lib/comments/store'
import type { PublicComment } from '@/components/game/comments/types'

const NOW = Date.parse('2026-12-12T12:00:00Z')
const ago = (ms: number) => new Date(NOW - ms).toISOString()
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const comment = (over: Partial<PublicComment> = {}): PublicComment => ({
  id: '1',
  author: { name: 'Kerrigal', head: null },
  body: 'Hola',
  createdAt: ago(HOUR),
  editedAt: null,
  mine: false,
  editable: false,
  reported: false,
  ...over,
})

describe('relativeTime', () => {
  it.each([
    [10_000, 'ahora'],
    [5 * MIN, 'hace 5 minutos'],
    [2 * HOUR, 'hace 2 horas'],
    [DAY, 'hace 1 día'],
    [3 * DAY, 'hace 3 días'],
    [8 * DAY, 'hace 1 semana'],
    [60 * DAY, 'hace 2 meses'],
    [400 * DAY, 'hace 1 año'],
  ])('%d ms atrás es «%s»', (elapsed, text) => {
    expect(relativeTime(ago(elapsed), NOW)).toBe(text)
  })

  it('un reloj adelantado no da un tiempo futuro', () => {
    expect(relativeTime(ago(-5 * MIN), NOW)).toBe('ahora')
  })
})

describe('menuOptions', () => {
  const ids = (options: ReturnType<typeof menuOptions>) => options.map((o) => o.id)

  it('sin sesión no hay menú', () => {
    expect(menuOptions(comment(), NOW, false)).toEqual([])
  })

  it('el propio dentro de los 15 minutos: Editar y Borrar', () => {
    const own = comment({ mine: true, editable: true, createdAt: ago(5 * MIN) })
    expect(ids(menuOptions(own, NOW, true))).toEqual(['edit', 'delete'])
  })

  it('el propio sin editable (el servidor ya cerró la ventana): solo Borrar', () => {
    const own = comment({ mine: true, editable: false })
    expect(ids(menuOptions(own, NOW, true))).toEqual(['delete'])
  })

  it('oculta Editar en el cliente cuando pasaron 15 minutos aunque siga editable', () => {
    const own = comment({ mine: true, editable: true, createdAt: ago(EDIT_WINDOW_MS + 1000) })
    expect(ids(menuOptions(own, NOW, true))).toEqual(['delete'])
  })

  it('el ajeno: Reportar', () => {
    const [report] = menuOptions(comment(), NOW, true)
    expect(report).toMatchObject({ id: 'report', label: 'Reportar', disabled: false })
  })

  it('el ajeno ya reportado: «Ya lo reportaste» desactivado', () => {
    const [done] = menuOptions(comment({ reported: true }), NOW, true)
    expect(done).toMatchObject({ id: 'reported', label: 'Ya lo reportaste', disabled: true })
  })
})

describe('counterLabel', () => {
  it('no enseña nada hasta pasar el 80 %', () => {
    expect(counterLabel(0)).toBeNull()
    expect(counterLabel(800)).toBeNull()
  })

  it('pasado el 80 %, dice cuántos caracteres quedan', () => {
    expect(counterLabel(801)).toBe('199 caracteres')
    expect(counterLabel(999)).toBe('1 caracter')
    expect(counterLabel(1000)).toBe('0 caracteres')
  })
})

describe('errorMessage', () => {
  it('429 al publicar: el límite por hora', () => {
    expect(errorMessage('post', 429).text).toBe(
      'Has publicado 5 comentarios en la última hora. Prueba más tarde.',
    )
  })

  it('403 blocked al publicar: la línea del bloqueo', () => {
    expect(errorMessage('post', 403, 'blocked')).toEqual({
      text: 'No puedes comentar en Torrente Arcano.',
      blocked: true,
    })
  })

  it('409 al editar: la ventana cerrada', () => {
    expect(errorMessage('edit', 409, 'edit_window_closed').text).toBe(
      'Ya pasaron los 15 minutos para editarlo.',
    )
  })

  it('un 404 al editar, borrar o reportar: el comentario ya no está', () => {
    for (const action of ['edit', 'delete', 'report'] as const) {
      expect(errorMessage(action, 404).text).toBe('Ese comentario ya no está.')
    }
  })

  it('cualquier otro error: un mensaje genérico para reintentar', () => {
    expect(errorMessage('post', 500).text).toBe('No se pudo enviar. Prueba otra vez.')
    expect(errorMessage('load', 0).text).toBe('No se pudieron cargar los comentarios.')
  })
})

describe('reportQuote', () => {
  it('cita al autor y el comienzo del comentario', () => {
    expect(reportQuote(comment({ body: 'Corto' }))).toBe('De Kerrigal: «Corto»')
  })

  it('corta a 70 caracteres y añade los puntos suspensivos', () => {
    const long = 'a'.repeat(100)
    expect(reportQuote(comment({ body: long }))).toBe(`De Kerrigal: «${'a'.repeat(70)}…»`)
  })
})

describe('PublicComment', () => {
  it('es la misma forma que la del servidor (la isla no puede importar store.ts)', () => {
    const fromServer = (c: ServerComment): PublicComment => c
    const toServer = (c: PublicComment): ServerComment => c
    expect([fromServer, toServer]).toHaveLength(2)
  })
})
