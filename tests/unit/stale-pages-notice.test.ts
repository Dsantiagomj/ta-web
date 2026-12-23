import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))
vi.mock('@/lib/site/cdn-purge', () => ({ scheduleCdnPurge: vi.fn() }))

// Un script escribe en otro proceso: sus revalidateTag no llegan al servidor, que sigue con las
// páginas que ya guardó. Al terminar lo dice, solo si cambió algo que se ve.

const outsideTheServer = () => {
  throw new Error('Invariant: static generation store missing in revalidateTag')
}

/** Módulos nuevos (lo apuntado vive en uno) y la salida del proceso, para dispararla a mano. */
async function setup() {
  vi.resetModules()
  const { noticeStalePagesOnExit, STALE_PAGES_NOTICE } =
    await import('../../scripts/stale-pages-notice')
  const hooks = await import('@/collections/revalidate-guides')
  const log = vi.fn()
  let exit = () => {}
  noticeStalePagesOnExit({ onExit: (listener) => (exit = listener), log })
  return { hooks, log, exit: () => exit(), notice: STALE_PAGES_NOTICE }
}

beforeEach(() => {
  revalidateTag.mockReset()
  revalidateTag.mockImplementation(outsideTheServer)
})

describe('el aviso de las páginas guardadas', () => {
  it('sale una vez, al terminar, si el script cambió algo que se ve', async () => {
    const { hooks, log, exit, notice } = await setup()
    hooks.revalidateGuidePages()
    hooks.revalidateChecklists()
    expect(log).not.toHaveBeenCalled()
    exit()
    expect(log.mock.calls).toEqual([[notice]])
  })

  it('no sale si no escribió nada (en seco, sin cambios o solo borradores)', async () => {
    const { log, exit } = await setup()
    exit()
    expect(log).not.toHaveBeenCalled()
  })

  it('no sale si el servidor sí caducó la etiqueta', async () => {
    revalidateTag.mockImplementation(() => {})
    const { hooks, log, exit } = await setup()
    hooks.revalidateGuidePages()
    exit()
    expect(log).not.toHaveBeenCalled()
  })

  it('sale con un dato del juego guardado sin cuenta, que no caduca nada', async () => {
    const { hooks, log, exit } = await setup()
    hooks.revalidateGameDataAfterCorrection({ doc: { id: 1 }, req: {} } as never)
    expect(revalidateTag).not.toHaveBeenCalled()
    exit()
    expect(log).toHaveBeenCalledOnce()
  })

  it('dice que hace falta un redeploy y que reiniciar no basta', async () => {
    const { notice } = await setup()
    expect(notice).toMatch(/redeploy/)
    expect(notice).toMatch(/reiniciar\S* no basta/i)
  })
})

describe('los scripts que arrancan Payload', () => {
  // Solo leen, o (seed-e2e) escriben en una base de pruebas antes de arrancar el servidor.
  const WITHOUT_NOTICE = [
    'scripts/dungeon-notes.ts',
    'scripts/links-legacy.ts',
    'scripts/redirects/build-stub-redirects.ts',
    'scripts/seed-e2e.ts',
    'scripts/url-map.ts',
  ]
  const scripts = readdirSync('scripts', { recursive: true, encoding: 'utf8' })
    .map((file) => join('scripts', file))
    .filter((file) => file.endsWith('.ts'))
    .map((file) => ({ file, source: readFileSync(file, 'utf8') }))
    .filter(({ source }) => source.includes('getPayload({ config'))

  it('avisan todos los que escriben contenido público, y solo ellos', () => {
    const silent = scripts
      .filter(({ source }) => !source.includes('\nnoticeStalePagesOnExit()\n'))
      .map(({ file }) => file)
    expect(silent.sort()).toEqual(WITHOUT_NOTICE)
  })
})
