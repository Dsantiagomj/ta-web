import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import { noStaticIndex, onlyIndex } from '@/app/(frontend)/index-route'

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
)
vi.mock('next/navigation', () => ({ notFound }))

// Las páginas públicas se generan una vez y se regeneran al cambiar el contenido (ISR): así la
// CDN de Railway guarda su HTML y Neon no se consulta en cada visita. Basta una llamada que
// lea la petición (cookies, headers, draftMode, searchParams) en su camino de render para que
// Next la pinte en cada petición con `Cache-Control: private, no-store`. Estas pruebas leen
// el código porque la regresión es silenciosa: la página sigue funcionando, solo cuesta más.

const FRONTEND = 'src/app/(frontend)'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}

const read = (path: string) => readFileSync(path, 'utf8')

// Lo que sí es dinámico a propósito: la búsqueda (?q=), el catálogo de diseño (solo fuera de
// producción), la vista previa de borradores, que necesita la sesión del panel, y las
// pantallas de miembros (/entrar y /cuenta), el modo compacto de Premium (/compacto), el
// planificador de Dofus (/planificador), el tablero (/tablero) y los intercambios
// de almas (/intercambios), que leen la sesión de cada petición.
const DYNAMIC = [
  `${FRONTEND}/entrar/`,
  `${FRONTEND}/cuenta/`,
  `${FRONTEND}/compacto/`,
  `${FRONTEND}/planificador/`,
  `${FRONTEND}/tablero/`,
  `${FRONTEND}/intercambios/`,
  `${FRONTEND}/buscar/`,
  `${FRONTEND}/sistema/`,
  `${FRONTEND}/vista-previa/`,
  // La ruta del proxy para las direcciones desconocidas.
  `${FRONTEND}/slug-conocido/`,
]

const publicFiles = [
  ...files(FRONTEND).filter(
    (path) => /\.tsx?$/.test(path) && !DYNAMIC.some((dynamic) => path.startsWith(dynamic)),
  ),
  // Lo que lee la página de cada documento: guías, logros, guías de Dofus, páginas y checklists.
  ...files('src/lib').filter((path) => path.endsWith('/published.ts')),
]

describe('páginas públicas estáticas', () => {
  it('ningún archivo de las páginas públicas lee la petición', () => {
    expect(publicFiles).toContain('src/lib/guides/published.ts')
    const offenders = publicFiles.filter((path) => {
      const source = read(path)
      return (
        /from 'next\/headers'/.test(source) ||
        /\bsearchParams\b/.test(source) ||
        /\bunstable_noStore\b|\bconnection\(\)/.test(source)
      )
    })
    // Las rutas de la API y los manejadores de ruta (vista-previa, og) no son páginas.
    expect(offenders.map((path) => relative(FRONTEND, path))).toEqual([])
  })

  it('el layout pinta el tema y el modo por defecto: la elección del visitante la aplica el script del <head>', () => {
    const layout = read(`${FRONTEND}/layout.tsx`)
    expect(layout).toContain('data-theme={DEFAULT_THEME}')
    expect(layout).toContain('data-mode={DEFAULT_MODE}')
    expect(layout).not.toMatch(/THEME_COOKIE|MODE_COOKIE|cookies\(/)
  })

  // Un día: la CDN de Railway guarda cada página ese tiempo, y lo que Torre publica sale antes
  // porque guardar vacía el HTML de la CDN (src/lib/site/cdn-purge.ts). Con diez minutos, casi
  // cada visita a una página poco vista llegaba a Railway (medido el 2026-12-03: 239
  // direcciones distintas en 400 peticiones).
  it('las páginas con contenido se regeneran cada día como mucho', () => {
    for (const page of [
      '[[...inicio]]/page.tsx',
      '[slug]/page.tsx',
      'checklists/[[...ruta]]/page.tsx',
      'guias-dofus/[[...ruta]]/page.tsx',
      'metalogros/[[...ruta]]/page.tsx',
      'juegos/[[...ruta]]/page.tsx',
      'juegos/[juego]/page.tsx',
      'almanax/[[...ruta]]/page.tsx',
    ]) {
      expect(read(`${FRONTEND}/${page}`), page).toMatch(/export const revalidate = 86400\b/)
    }
  })

  it('/[slug] no pinta ninguna página en el build, que no tiene base de datos: la primera visita la genera', () => {
    expect(read(`${FRONTEND}/[slug]/page.tsx`)).toMatch(
      /export function generateStaticParams\(\) \{\s*return \[\]\s*\}/,
    )
  })

  it('la portada y los índices tampoco: son rutas de captura opcional sin ninguna pregenerada', () => {
    for (const page of [
      '[[...inicio]]/page.tsx',
      'checklists/[[...ruta]]/page.tsx',
      'guias-dofus/[[...ruta]]/page.tsx',
      'metalogros/[[...ruta]]/page.tsx',
      'juegos/[[...ruta]]/page.tsx',
      'almanax/[[...ruta]]/page.tsx',
    ]) {
      const source = read(`${FRONTEND}/${page}`)
      expect(source, page).toContain('export const generateStaticParams = noStaticIndex')
      expect(source, page).toContain('await onlyIndex(params)')
    }
    expect(noStaticIndex()).toEqual([])
  })

  it('la búsqueda y el catálogo se pintan siempre en la petición, nunca en el build', () => {
    for (const page of ['buscar/page.tsx', 'sistema/page.tsx']) {
      expect(read(`${FRONTEND}/${page}`), page).toMatch(/export const dynamic = 'force-dynamic'/)
    }
  })

  it('la vista previa es dinámica y está en su propia ruta', () => {
    const preview = read(`${FRONTEND}/vista-previa/[slug]/page.tsx`)
    expect(preview).toMatch(/export const dynamic = 'force-dynamic'/)
    expect(preview).toContain('previewSource')
  })
})

describe('onlyIndex', () => {
  it('en la dirección del índice no hace nada', async () => {
    await expect(onlyIndex(Promise.resolve({}))).resolves.toBeUndefined()
    await expect(onlyIndex(Promise.resolve({ ruta: undefined }))).resolves.toBeUndefined()
    expect(notFound).not.toHaveBeenCalled()
  })

  it('una dirección más larga (/checklists/otra-cosa) es 404', async () => {
    await expect(onlyIndex(Promise.resolve({ ruta: ['otra-cosa'] }))).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
  })
})
