import type { Payload } from 'payload'
import { beforeEach, expect, it, vi } from 'vitest'

import { refreshTask } from '../../scripts/refresh-game-data-task'

// Un refresco que muere a medias (sin memoria, un despliegue) no puede avisar: lo hace el que
// lo encuentra cortado.
const start = vi.hoisted(() => vi.fn())
vi.mock('@/lib/game-data/refresh-runs', () => ({ startGameDataRefresh: start }))
vi.mock('@/lib/achievements/dungeon-report', () => ({ dungeonNoteReport: async () => ({}) }))
vi.mock('@/lib/achievements/dungeon-report-lines', () => ({ dungeonReportLines: () => [] }))

const report = vi.fn(async () => {})
const task = () => refreshTask({} as Payload, report)

beforeEach(() => {
  report.mockClear()
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

it('avisa de que el refresco anterior se cortó, y sigue con el suyo', async () => {
  start.mockResolvedValue({ status: 'started', cut: true, done: Promise.resolve({ status: 'ok' }) })
  await task()
  expect(report).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ message: 'El refresco anterior se cortó sin acabar' }),
  )
})

it('sin uno cortado no avisa de nada', async () => {
  start.mockResolvedValue({
    status: 'started',
    cut: false,
    done: Promise.resolve({ status: 'ok' }),
  })
  await task()
  expect(report).not.toHaveBeenCalled()
})

it.each(['failed', 'partial'])(
  'un refresco «%s» lanza, para que el script avise',
  async (status) => {
    start.mockResolvedValue({ status: 'started', cut: false, done: Promise.resolve({ status }) })
    await expect(task()).rejects.toThrow()
  },
)
