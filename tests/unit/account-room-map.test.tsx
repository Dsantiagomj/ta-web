// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { RoomMap } from '@/components/members/room/RoomMap'
import type { Theme } from '@/lib/theme/theme'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  root = createRoot(host)
})
afterEach(() => act(() => root.unmount()))

const show = (theme: Theme) => act(() => root.render(<RoomMap theme={theme} />))
const map = (theme: Theme) => host.querySelector<HTMLImageElement>(`img[src*="sala-${theme}-"]`)
const load = (theme: Theme) => act(() => map(theme)!.dispatchEvent(new Event('load')))

describe('RoomMap', () => {
  it('la sala nueva espera a llegar, barre a la vieja y la vieja se va', () => {
    show('amakna')
    load('amakna')
    expect(map('amakna')!.dataset.enter).toBeUndefined()

    show('bonta')
    expect(map('amakna')).not.toBeNull()
    expect(map('bonta')!.dataset.enter).toBe('wait')
    load('bonta')
    expect(map('bonta')!.dataset.enter).toBe('go')
    act(() => map('bonta')!.dispatchEvent(new Event('animationend', { bubbles: true })))
    expect(map('amakna')).toBeNull()
    expect(map('bonta')!.dataset.enter).toBeUndefined()
  })

  it('si el tema vuelve antes de llegar la nueva, la que ya estaba cargada sale enseguida', () => {
    show('bonta')
    load('bonta')
    show('amakna')
    show('bonta')
    expect(map('bonta')!.dataset.enter).toBe('go')
  })
})
