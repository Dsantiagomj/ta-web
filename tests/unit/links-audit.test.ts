import { describe, expect, it } from 'vitest'

import {
  classifyTarget,
  createParser,
  extractPage,
  findOffsiteLinks,
  findUnlinked,
  summary,
  toCsv,
} from '../../scripts/links-audit/analyze'

const parse = createParser()
const page = (path: string, html: string) => extractPage(parse(html), path)

const target = page('/barnabe-en-el-espacio', '<main><h1>Barnabé en el espacio</h1></main>')
const longTarget = page('/toma-de-conciencia', '<main><h1>Toma de conciencia</h1></main>')

const guide = (body: string) => page('/la-guia', `<main><h1>La guía</h1>${body}</main>`)

describe('findUnlinked', () => {
  it('reporta una fila de Prerrequisitos que es exactamente un título', () => {
    const g = guide(
      '<section aria-labelledby="x-pre"><ul><li>Barnabe en el Espacio</li></ul></section>',
    )
    const rows = findUnlinked([target, g])
    expect(rows).toEqual([
      expect.objectContaining({
        categoria: 'prerrequisito',
        pagina: '/la-guia',
        destino: '/barnabe-en-el-espacio',
        contexto: 'título exacto',
      }),
    ])
  })

  it('reporta una fila que contiene un título de dos palabras o más', () => {
    const g = guide(
      '<section aria-labelledby="x-pre"><ul><li>Logro: Toma de conciencia en curso</li></ul></section>',
    )
    const rows = findUnlinked([longTarget, g])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ categoria: 'prerrequisito', contexto: 'contiene un título' })
  })

  it('no reporta una fila que ya lleva enlace', () => {
    const g = guide(
      '<section aria-labelledby="x-pre"><ul><li><a href="/barnabe-en-el-espacio">Barnabé en el espacio</a></li></ul></section>',
    )
    expect(findUnlinked([target, g])).toEqual([])
  })

  it('reporta un título como texto entero de un elemento, con su contexto', () => {
    const g = guide(
      '<div class="guide-body"><p>Antes habla con <strong>Barnabé en el espacio</strong>.</p></div>',
    )
    const rows = findUnlinked([target, g])
    expect(rows).toEqual([
      expect.objectContaining({
        categoria: 'mencion',
        texto: 'Barnabé en el espacio',
        contexto: 'cuerpo',
      }),
    ])
  })

  it('reporta un nombre entre «…» sin enlazar y no uno enlazado', () => {
    const plain = guide('<p>Mira «barnabe en el espacio» antes.</p>')
    expect(findUnlinked([target, plain]).map((r) => r.categoria)).toEqual(['cita'])
    const linked = guide(
      '<p>Mira «<a href="/barnabe-en-el-espacio">Barnabé en el espacio</a>» antes.</p>',
    )
    expect(findUnlinked([target, linked])).toEqual([])
  })

  it('una página no se menciona a sí misma', () => {
    expect(
      findUnlinked([
        page(
          '/barnabe-en-el-espacio',
          '<main><h1>Barnabé en el espacio</h1><p>«Barnabé en el espacio»</p></main>',
        ),
      ]),
    ).toEqual([])
  })
})

describe('findOffsiteLinks y classifyTarget', () => {
  const base = 'https://www.torrentearcano.com'
  const g = guide(
    '<a href="/viejo/">Viejo</a><a href="https://www.torrentearcano.com/la-guia">Ella</a><a href="https://otro.com/x">Fuera</a><a href="/la-guia#paso">Ancla</a>',
  )

  it('devuelve solo los enlaces del sitio que no están en el sitemap', () => {
    const links = findOffsiteLinks([g], new Set(['/la-guia']), base)
    expect(links).toEqual([{ page: '/la-guia', text: 'Viejo', href: '/viejo/', target: '/viejo' }])
  })

  it('/x y /x/ son el mismo destino', () => {
    const page = guide('<a href="/viejo/">Uno</a><a href="/viejo">Dos</a>')
    const targets = findOffsiteLinks([page], new Set(['/la-guia']), base).map((l) => l.target)
    expect(new Set(targets)).toEqual(new Set(['/viejo']))
  })

  it('clasifica redirección, roto y location duplicada', () => {
    expect(
      classifyTarget({ status: 301, locations: ['/a'], finalStatus: 200, finalPath: '/a' }),
    ).toEqual({
      categoria: 'enlace-redireccion',
      contexto: '301 -> /a',
    })
    expect(classifyTarget({ status: 410, locations: [] })?.categoria).toBe('enlace-roto')
    expect(classifyTarget({ status: 404, locations: [] })?.categoria).toBe('enlace-roto')
    expect(classifyTarget({ status: 301, locations: ['/a', '/a'] })?.categoria).toBe(
      'enlace-location-doble',
    )
    expect(classifyTarget({ status: 200, locations: [] })).toBeUndefined()
  })
})

describe('toCsv y summary', () => {
  const rows = [
    { categoria: 'cita' as const, pagina: '/p', texto: 'a, «b»', destino: '/d', contexto: 'x"y' },
  ]

  it('escribe la cabecera y escapa comas y comillas', () => {
    expect(toCsv(rows)).toBe(
      'categoria,pagina,texto,destino,contexto\ncita,/p,"a, «b»",/d,"x""y"\n',
    )
  })

  it('cuenta por categoría en español', () => {
    const text = summary(rows, 3)
    expect(text).toContain('3 páginas')
    expect(text).toContain('Nombres entre «…» sin enlazar: 1')
    expect(text).toContain('Enlaces rotos (404/410): 0')
  })

  it('cuenta los destinos que no respondieron', () => {
    const unchecked = [{ ...rows[0]!, categoria: 'sin-comprobar' as const }]
    expect(summary(unchecked, 1)).toContain('Enlaces sin comprobar (sin respuesta): 1')
  })
})
