// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it } from 'vitest'

import { runModeScript } from '@/lib/theme/mode-shell'

const root = document.documentElement
beforeEach(() => {
  document.head.innerHTML = '<script data-mode-script>/* el modo */</script>'
})
afterEach(() => root.removeAttribute('data-js'))

/** Los scripts que entran en el <head> mientras corre. */
const added = (run: () => void) => {
  const seen: string[] = []
  const append = document.head.append.bind(document.head)
  document.head.append = (...nodes) => {
    seen.push(...nodes.map((node) => (node as Element).textContent ?? ''))
    append(...nodes)
  }
  run()
  document.head.append = append
  return seen
}

it('sin data-js, el script del <head> no corrió: corre una copia y no la deja', () => {
  expect(added(runModeScript)).toEqual(['/* el modo */'])
  expect(document.head.querySelectorAll('script')).toHaveLength(1)
})

it('con data-js ya corrió: no se repite', () => {
  root.setAttribute('data-js', '')
  expect(added(runModeScript)).toEqual([])
})
