import { describe, expect, it } from 'vitest'

import { pageContent } from '../e2e/same-content'

const flight = (rows: string) => `<script>self.__next_f.push(${JSON.stringify([1, rows])})</script>`

const page = ({ list = 'S_1', foot = 'S_2', text = 'Misiones', head = '', rows = '' } = {}) =>
  `<html><head>${head}<title>Buscar</title></head><body>` +
  `<section aria-labelledby="_${list}_-m"><h2 id="_${list}_-m">${text}</h2></section>` +
  `<footer aria-labelledby="_${foot}_-f"><h2 id="_${foot}_-f">Explorar</h2></footer>` +
  `${flight(rows)}</body></html>`

describe('pageContent', () => {
  it('es igual si React solo pinta los trozos en otro orden', () => {
    const first = page({
      head: '<link rel="preload" as="image" href="/a.webp"/>',
      rows: '5:["$","h2",null,{"id":"_S_1_-m"}]\n6:["$L5","Explorar"]\n',
    })
    const later = page({
      list: 'S_3',
      foot: 'S_1',
      head: '<link rel="preload" href="/a.webp" as="image"/><script src="/x.js" async=""></script>',
      rows: '2a:["$L2b","Explorar"]\n2b:["$","h2",null,{"id":"_S_3_-m"}]\n',
    })
    expect(pageContent(later)).toEqual(pageContent(first))
  })

  it.each([
    ['un texto', { text: 'Hola, Torre' }],
    ['una etiqueta de la cabecera', { head: '<meta name="robots" content="noindex"/>' }],
    ['un id que apunta a otro título', { foot: 'S_1' }],
    ['un texto que solo va en los datos incrustados', { rows: '5:{"name":"Torre"}\n' }],
  ])('cambia con %s', (_, change) => {
    expect(pageContent(page(change))).not.toEqual(pageContent(page()))
  })
})
