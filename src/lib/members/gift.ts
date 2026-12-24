// El regalo de Navidad de 2026: toda cuenta nueva nace con Premium hasta el 31 de diciembre. Aquí
// solo sus fechas y su texto, sin base de datos: lo leen el registro (sign-up-gift.ts), las
// pantallas que lo cuentan y /premium, que es ISR. Pasado el fin todo se apaga solo.
type Env = Record<string, string | undefined>

/** El mismo plan que las cuentas que ya existían recibieron a mano: el panel y el deshacer valen igual. */
export const GIFT_PLAN = 'navidad-2026'

/** El último milisegundo del 31 de diciembre en España. */
export const GIFT_ENDS = new Date('2026-12-31T23:59:59.999+01:00')

/** Si una cuenta creada en `now` trae el regalo. `MEMBERS_GIFT_DISABLED=1` lo apaga antes. */
export const giftOpen = (env: Env, now: Date): boolean =>
  now < GIFT_ENDS && env.MEMBERS_GIFT_DISABLED?.trim() !== '1'

export const giftStrings = {
  label: 'Regalo de Navidad:',
  signUp: 'tu cuenta trae Premium hasta el 31 de diciembre.',
  welcome: 'tienes Premium hasta el 31 de diciembre.',
  premium: 'todas las cuentas tienen Premium hasta el 31 de diciembre, también las nuevas.',
} as const
