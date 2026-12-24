import { comeBack, SIDE, takeWay } from '@/components/board/come-back'

import { tradesWay, type WayBack } from './way-back'

/**
 * La vuelta a la lista del Ocre: `open` abre el panel con lo que se veía. Se espera a que la isla de
 * la lista pinte lo que se tiene, que es lo que da la altura. Con `restored` la página la guardó
 * entera el navegador: ya tiene su altura y, si no cabe a un lado, el panel se cierra.
 */
export function backToList(
  slot: HTMLElement,
  restored: boolean,
  open: (way: WayBack) => Promise<void>,
  close: () => void,
): (() => void) | undefined {
  const way = takeWay(tradesWay, restored)
  if (!way) return
  if (!restored) {
    const find = () =>
      document.querySelector('.sl-win [data-ck-wait]:disabled')
        ? null
        : slot.querySelector<HTMLButtonElement>('button')
    return comeBack(way, find, () => open(way))
  }
  if (window.matchMedia(SIDE).matches) void open(way)
  else close()
}
