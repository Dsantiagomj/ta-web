import { describe, expect, it } from 'vitest'

import { breadcrumbPreview, parentId, searchResult } from '@/lib/site-pages/preview'

// Lo que enseñan las vistas previas de «En Google» y «Dónde va» de las páginas del panel.

describe('searchResult', () => {
  it('con título y descripción SEO, enseña esos', () => {
    expect(
      searchResult({
        slug: 'frigost',
        title: 'Frigost',
        metaTitle: 'Cómo llegar a Frigost',
        metaDescription: 'Nivel 50.',
      }),
    ).toEqual({
      address: 'torrentearcano.com › frigost',
      title: 'Cómo llegar a Frigost',
      description: 'Nivel 50.',
    })
  })

  it('sin título SEO usa el de la página; sin descripción, ninguna (la web pone el texto)', () => {
    const result = searchResult({ slug: 'frigost', title: 'Frigost', metaTitle: '  ' })
    expect(result.title).toBe('Frigost')
    expect(result.description).toBeNull()
  })

  it('sin dirección ni título, deja huecos que el componente rellena', () => {
    expect(searchResult({})).toEqual({
      address: 'torrentearcano.com',
      title: '',
      description: null,
    })
  })
})

describe('breadcrumbPreview', () => {
  it('Inicio, la página superior publicada y el título', () => {
    expect(
      breadcrumbPreview({ title: 'Cómo llegar', parent: { title: 'Frigost', state: 'published' } }),
    ).toEqual({ trail: ['Inicio', 'Frigost', 'Cómo llegar'], parentHidden: false })
  })

  it('una página superior sin publicar no sale en las migas, como en la web', () => {
    expect(
      breadcrumbPreview({ title: 'Cómo llegar', parent: { title: 'Frigost', state: 'preparing' } }),
    ).toEqual({ trail: ['Inicio', 'Cómo llegar'], parentHidden: true })
  })

  it('sin página superior, solo Inicio y el título; sin título, un hueco', () => {
    expect(breadcrumbPreview({ title: '', parent: null })).toEqual({
      trail: ['Inicio', 'Esta página'],
      parentHidden: false,
    })
  })
})

describe('parentId', () => {
  it('lee el id de un valor suelto o de uno con relación', () => {
    expect(parentId(4)).toBe('4')
    expect(parentId('7')).toBe('7')
    expect(parentId({ value: 9, relationTo: 'pages' })).toBe('9')
    expect(parentId(null)).toBeNull()
    expect(parentId('')).toBeNull()
  })
})
