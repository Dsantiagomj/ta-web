import { act } from 'react'

// La cuenta abre su escena en la barra (scenes/scenes-ui.ts), que se queda con la primera que ve:
// todas las pruebas de un archivo montan el botón dentro de la misma.
const bar = document.createElement('header')
bar.dataset.siteHeader = ''

/** Dónde se monta el botón de la cuenta. */
export function accountHost(): HTMLElement {
  const host = document.createElement('div')
  bar.replaceChildren(host)
  document.body.append(bar)
  return host
}

/** Lo que en la web baja al acercarse al botón, antes del clic. */
export const loadAccountScene = () =>
  Promise.all([
    import('@/components/site/AccountMenu'),
    import('@/components/site/scenes/scenes-ui'),
  ])

export const accountButton = () =>
  bar.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!

/** La escena abierta; al cerrarse queda oculta. */
export const accountMenu = () => bar.querySelector<HTMLElement>('.acct-menu:not([hidden])')

/** Pulsa el botón de la cuenta y espera a que la escena se abra o se cierre. */
export const pressAccount = () =>
  act(async () => {
    accountButton().click()
    for (let i = 0; i < 20; i++) await Promise.resolve()
  })
