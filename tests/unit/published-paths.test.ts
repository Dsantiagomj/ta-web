import { describe, expect, it } from 'vitest'

import type { SearchIndex } from '@/lib/search/guide-index'

import { publishedPaths } from '../e2e/published-paths'

// Las páginas que maquetacion.spec.ts revisa en un sitio desplegado, del índice público de la
// búsqueda: producción no sirve la API REST de Payload en el host del sitio.

const index: SearchIndex = {
  guides: [['Guía', 'una-guia', null, null]],
  achievements: [['Logro', 'un-logro', 'Grupo', 3]],
  metalogros: [['Grupo', 'grupo', '1 logro']],
  content: [
    ['checklist', 'Vieja', 'https://www.example.com/vieja', null],
    ['dofus', 'Ocre', '/dofus-ocre', null],
    ['checklist', 'Nebuloso', '/checklist-nebuloso', null],
    ['checklist', 'Ocre', '/checklist-ocre', null],
    ['pagina', 'Emotes', '/emotes', null],
  ],
}

describe('publishedPaths', () => {
  it('da la primera página de cada tipo y todas las checklists de este sitio', () => {
    expect(publishedPaths(index)).toEqual({
      guide: '/una-guia',
      achievement: '/un-logro',
      dofus: '/dofus-ocre',
      page: '/emotes',
      checklists: ['/checklist-nebuloso', '/checklist-ocre'],
    })
  })

  it('lo que no hay queda sin ruta', () => {
    expect(publishedPaths({ guides: [] })).toEqual({ checklists: [] })
  })
})
