import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { READER_FILES, READER_PATH } from '@/lib/dofus-import/client/reader-files'
import { readerHeaders } from '@/lib/site/reader-headers'

// El lector de texto se sirve desde public/lector/<versión>, sin pedir nada a terceros. Al subir
// tesseract.js: copia aquí los archivos de su paquete, en una carpeta con la versión nueva, y
// borra la anterior.

const root = process.cwd()
const packageDir = realpathSync(path.join(root, 'node_modules/tesseract.js'))
const { version } = JSON.parse(readFileSync(path.join(packageDir, 'package.json'), 'utf8')) as {
  version: string
}
const folder = path.join(root, 'public', READER_PATH)
const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')

describe('los archivos del lector', () => {
  it('están en la carpeta de la versión instalada, y solo en ella', () => {
    expect(READER_PATH).toBe(`/lector/${version}`)
    expect(readdirSync(path.join(root, 'public/lector'))).toEqual([version])
    expect(readdirSync(folder).sort()).toEqual(
      [...Object.values(READER_FILES), 'LICENSE.txt'].sort(),
    )
  })

  it('son los del paquete', () => {
    expect(hash(path.join(folder, READER_FILES.worker))).toBe(
      hash(path.join(packageDir, 'dist/worker.min.js')),
    )
    expect(hash(path.join(folder, READER_FILES.core))).toBe(
      hash(path.join(packageDir, '../tesseract.js-core', READER_FILES.core)),
    )
  })

  it('el modelo es el del español de tessdata «best», en enteros', () => {
    // https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa@1.0.0/4.0.0_best_int/spa.traineddata.gz
    expect(hash(path.join(folder, READER_FILES.model))).toBe(
      '40be52f97b5d4eb7460073dc1f94cd546b27150333c0bf854ed7e7132db6bceb',
    )
  })

  it('se guardan para siempre: la carpeta cambia con la versión', async () => {
    expect(await readerHeaders()).toEqual([
      {
        source: `/lector/${version}/:path*`,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ])
  })
})
