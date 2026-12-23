import { vi } from 'vitest'

/** Un `EventSource` que manda lo que la prueba quiere: happy-dom no trae ninguno. */
export class FakeEventSource extends EventTarget {
  static all: FakeEventSource[] = []
  onerror: (() => void) | null = null
  closed = false
  constructor(public url: string) {
    super()
    FakeEventSource.all.push(this)
  }
  close() {
    this.closed = true
  }
  says(name: string, data: unknown = 1) {
    this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }))
  }
  fails() {
    this.onerror?.()
  }
}

/** Las conexiones abiertas ahora. */
export const open = () => FakeEventSource.all.filter(({ closed }) => !closed)

export function stubEventSource() {
  FakeEventSource.all = []
  vi.stubGlobal('EventSource', FakeEventSource)
}

/** Tapa o descubre la pestaña. */
export function look(visibility: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: visibility })
  document.dispatchEvent(new Event('visibilitychange'))
}
