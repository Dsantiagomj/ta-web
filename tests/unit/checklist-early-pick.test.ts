// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { earlyPickScript } from '@/components/checklist/early-pick'

// El clic en un paso antes de que llegue la isla.
describe('earlyPickScript', () => {
  const click = () => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.querySelector('a')!.dispatchEvent(event)
    return event.defaultPrevented
  }

  beforeAll(() => {
    new Function(earlyPickScript)()
  })
  beforeEach(() => {
    vi.restoreAllMocks()
    history.replaceState(null, '', '/checklist-x')
    document.body.innerHTML = '<main class="ck"><a data-pick="3" href="#x">3</a></main>'
  })

  it('mientras la isla puede llegar, deja el paso en la dirección', () => {
    vi.spyOn(performance, 'now').mockReturnValue(3_000)
    expect(click()).toBe(true)
    expect(location.hash).toBe('#paso-3')
  })

  it('si la isla ya no llega, el enlace lleva a la página del paso', () => {
    vi.spyOn(performance, 'now').mockReturnValue(12_001)
    expect(click()).toBe(false)
  })
})
