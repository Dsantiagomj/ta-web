import { readFileSync } from 'node:fs'

import { load } from 'js-yaml'
import { expect, it } from 'vitest'

// Un job colgado ocupa su sitio 6 horas si no tiene tope: cada uno del CI lleva el suyo.
const { jobs } = load(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  jobs: Record<string, { 'timeout-minutes'?: number }>
}

it.each(Object.keys(jobs))('el job %s del CI tiene un tope de tiempo', (name) => {
  const limit = jobs[name]['timeout-minutes']
  expect(limit).toBeGreaterThan(0)
  expect(limit).toBeLessThanOrEqual(40)
})
