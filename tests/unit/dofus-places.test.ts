import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { BOSS_FIGURES, bossFigure, DOFUS_PLACES, dofusPlace } from '@/lib/dofus-guides/places'

// El arte del índice /guias-dofus: cada Dofus de la tabla tiene sus archivos, no sobra ninguno y
// un Dofus nuevo, que aún no tiene, no rompe nada.

const FOLDER = path.resolve('public')
const filesOf = (slug: string) => {
  const place = dofusPlace(slug)!
  return [place.egg, ...place.srcSet.split(', ').map((source) => source.split(' ')[0]!)]
}

describe('dofusPlace', () => {
  it('da el lugar en sus dos anchos y el huevo en grande', () => {
    expect(dofusPlace('dofus-vulbis')).toEqual({
      src: '/img/dofus/lugar-dofus-vulbis-800.avif',
      srcSet:
        '/img/dofus/lugar-dofus-vulbis-800.avif 800w, /img/dofus/lugar-dofus-vulbis-1600.avif 1600w',
      egg: '/img/dofus/huevo-dofus-vulbis.avif',
    })
  })

  it('el Nebuloso, cuya guía es /misiones-nebuloso, lleva el arte de su huevo', () => {
    expect(dofusPlace('misiones-nebuloso')?.egg).toBe('/img/dofus/huevo-dofus-nebuloso.avif')
  })

  it('un Dofus sin arte no tiene lugar', () => {
    expect(dofusPlace('dofus-nuevo')).toBeUndefined()
    expect(dofusPlace('constructor')).toBeUndefined()
  })

  it('cada archivo de la tabla existe y en la carpeta no sobra ninguno', () => {
    const used = [
      ...Object.keys(DOFUS_PLACES).flatMap(filesOf),
      ...BOSS_FIGURES.map((id) => bossFigure(id)!),
    ]
    expect(used.filter((file) => !existsSync(path.join(FOLDER, file)))).toEqual([])
    const there = readdirSync(path.join(FOLDER, 'img/dofus')).map((file) => `/img/dofus/${file}`)
    expect(there.filter((file) => !used.includes(file))).toEqual([])
  })
})
