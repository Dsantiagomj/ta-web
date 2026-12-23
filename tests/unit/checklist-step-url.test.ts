import { describe, expect, it } from 'vitest'

import {
  checklistStepUrl,
  checklistTotalsUrl,
  stepNumber,
  stepPagePath,
  totalsPagePath,
  wantsPreview,
} from '@/lib/checklists/step-url'
import { checklistFragmentResponse } from '@/lib/checklists/step-response'

// Las direcciones de un paso suelto: el trozo de HTML que pide la isla y la página que lee quien
// navega sin JavaScript.

describe('checklistStepUrl', () => {
  it('pide el paso por su ID, con la versión del contenido que pintó la página', () => {
    expect(checklistStepUrl({ slug: 'nebuloso', stepId: 'abc', stamp: 'f00' })).toBe(
      '/api/pasos/nebuloso/abc?v=f00',
    )
  })

  it('en la vista previa pide el borrador', () => {
    const url = checklistStepUrl({ slug: 'nebuloso', stepId: 'a b', stamp: 'f', preview: true })
    expect(url).toBe('/api/pasos/nebuloso/a%20b?v=f&vista-previa=1')
    expect(wantsPreview(`http://x${url}`)).toBe(true)
    expect(wantsPreview('http://x/api/pasos/a/b?vista-previa=0')).toBe(false)
    expect(wantsPreview('http://x/api/pasos/a/b')).toBe(false)
  })
})

describe('Objetos', () => {
  it('su trozo lleva la misma versión que los pasos, y en la vista previa pide el borrador', () => {
    expect(checklistTotalsUrl({ slug: 'nebuloso', stamp: 'f00' })).toBe(
      '/api/objetos/nebuloso?v=f00',
    )
    expect(checklistTotalsUrl({ slug: 'nebuloso', stamp: 'f00', preview: true })).toBe(
      '/api/objetos/nebuloso?v=f00&vista-previa=1',
    )
  })

  it('sin JavaScript es una página: /<slug>/objetos', () => {
    expect(totalsPagePath('nebuloso')).toBe('/nebuloso/objetos')
  })
})

describe('la página del paso', () => {
  it('es /<slug>/paso/<n>', () => {
    expect(stepPagePath('nebuloso', 12)).toBe('/nebuloso/paso/12')
  })

  it('solo vale un número escrito como lo enlaza la lista', () => {
    expect(stepNumber('12')).toBe(12)
    for (const value of ['0', '012', '-1', '1.5', '1e2', 'x', '', '12345']) {
      expect(stepNumber(value), value).toBeNull()
    }
  })
})

describe('checklistFragmentResponse', () => {
  it('es HTML que guardan el navegador cinco minutos y la CDN un día', async () => {
    const response = checklistFragmentResponse('<article></article>', false)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8')
    expect(response.headers.get('Cache-Control')).toMatch(/^public, max-age=300, s-maxage=86400\b/)
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex')
    expect(await response.text()).toBe('<article></article>')
  })

  it('un borrador no se guarda en ninguna caché', () => {
    expect(checklistFragmentResponse('', true).headers.get('Cache-Control')).toBe(
      'private, no-store',
    )
  })

  it('un paso que no existe es un 404 que nadie guarda', () => {
    const response = checklistFragmentResponse(null, false)
    expect(response.status).toBe(404)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  })
})
