import { readFileSync } from 'node:fs'

import { load } from 'js-yaml'
import { expect, it } from 'vitest'

// El CI (.github/workflows/ci.yml). Los topes de tiempo van en ci-timeouts.test.ts y qué corre
// cada cambio en ci-scope.test.ts.
const workflow = load(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  concurrency: { group: string; 'cancel-in-progress': string }
}

// Con un solo grupo para main, un push esperaba a que acabara el CI del anterior: hasta diez
// minutos parado antes de cada release.
it('en main cada commit corre sin esperar al anterior; en un PR, el push nuevo cancela', () => {
  expect(workflow.concurrency).toEqual({
    group: "ci-${{ github.event_name == 'pull_request' && github.ref || github.sha }}",
    'cancel-in-progress': "${{ github.event_name == 'pull_request' }}",
  })
})
