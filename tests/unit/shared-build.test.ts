import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// En CI, Next se compila una vez y ese build sirve a las E2E y a Lighthouse, cada una con sus
// variables. Next escribe en el build el valor de `process.env.NEXT_PUBLIC_X`: leída así, la
// variable se quedaría con lo que valía al compilar. Se lee del `env` entero, al servir.
const FROZEN = /process\.env(\.NEXT_PUBLIC_[A-Z]|\[\s*['"`]NEXT_PUBLIC_)/

it('ninguna variable NEXT_PUBLIC_ queda fijada en el build', () => {
  const files = execFileSync('git', ['ls-files', 'src', 'next.config.ts'], { encoding: 'utf8' })
    .split('\n')
    .filter((file) => /\.(m?[jt]s|tsx)$/.test(file))

  expect(files.length).toBeGreaterThan(0)
  expect(files.filter((file) => FROZEN.test(readFileSync(file, 'utf8')))).toEqual([])
  expect(FROZEN.test('process.env.NEXT_PUBLIC_SITE_URL')).toBe(true)
  expect(FROZEN.test("process.env['NEXT_PUBLIC_SITE_URL']")).toBe(true)
})
