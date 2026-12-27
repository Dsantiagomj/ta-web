// Prepara cada captura fuera del hilo de la página, para que nada se trabe mientras se lee.
import { prepare } from '../prepare'

export interface PrepareRequest {
  turn: number
  pixels: ArrayBuffer
  from: [width: number, height: number]
  to: [width: number, height: number]
}

const scope = self as unknown as {
  onmessage: (event: MessageEvent<PrepareRequest>) => void
  postMessage: (message: unknown, transfer: Transferable[]) => void
}

scope.onmessage = ({ data: { turn, pixels, from, to } }) => {
  const { buffer } = prepare(new Uint8ClampedArray(pixels), ...from, ...to)
  scope.postMessage({ turn, pixels: buffer }, [buffer])
}
