import { beforeEach, describe, expect, it, vi } from 'vitest'

// Las celdas de las columnas de las listas (S6): leen como la cuenta del panel que mira la
// lista, y no rompen el render cuando Payload las pinta fuera de la tabla, sin fila.
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: <T,>(fn: T) => fn,
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))

const { GuideCoverageCell, GuidePlaceCell } =
  await import('@/components/admin/list-cells/ListCells')

const editor = { id: 1, collection: 'users', role: 'editor' }
const payload = {
  auth: vi.fn(async () => ({ user: editor as unknown })),
  find: vi.fn(async () => ({ docs: [] })),
}

beforeEach(() => {
  payload.auth.mockClear()
  payload.find.mockClear()
})

describe('celdas de las listas', () => {
  it('sin fila no pintan nada ni preguntan a la base', async () => {
    const props = { payload, rowData: undefined } as never
    expect(await GuidePlaceCell(props)).toBeNull()
    expect(await GuideCoverageCell(props)).toBeNull()
    expect(payload.find).not.toHaveBeenCalled()
  })

  it('leen con los permisos de la cuenta del panel, no saltándoselos', async () => {
    await GuidePlaceCell({ payload, rowData: { quest: 5 } } as never)
    await GuideCoverageCell({ payload, rowData: { quests: [{ quests: [5] }] } } as never)
    expect(payload.find).toHaveBeenCalledTimes(2)
    for (const [args] of payload.find.mock.calls as unknown as [Record<string, unknown>][]) {
      expect(args).toMatchObject({ overrideAccess: false, user: editor })
    }
  })

  it('sin sesión del panel no leen nada', async () => {
    payload.auth.mockResolvedValueOnce({ user: null })
    expect(await GuidePlaceCell({ payload, rowData: { quest: 5 } } as never)).toBeNull()
    expect(payload.find).not.toHaveBeenCalled()
  })
})
