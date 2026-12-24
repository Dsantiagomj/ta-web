// Los textos del botón de la lista del Ocre y de sus tarjetas (DESIGN.md, Soul trades), aparte: el
// panel trae los suyos al abrirlo.
export const tradeButtonStrings = {
  title: 'Cambiar almas',
  due: { one: 'Te toca responder', many: (n: number) => `${n} ofertas por responder` },
  /** Con Premium: a los dos les sirve. */
  fits: {
    one: '1 persona encaja contigo',
    many: (n: number) => `${n} personas encajan contigo`,
  },
  /** Con cuenta gratis: ofrecen algo que falta. */
  gets: {
    one: '1 persona ofrece las que te faltan',
    many: (n: number) => `${n} personas ofrecen las que te faltan`,
  },
  unread: 'Hay algo nuevo',
  /** En la tarjeta de un alma que falta. */
  chip: (n: number) => `La ${n === 1 ? 'ofrece' : 'ofrecen'} ${n}`,
  /** En la de una repetida que se ofrece. */
  badge: (n: number) => `Ofreces ${n}`,
  failed: 'No se pudo abrir. Prueba otra vez.',
} as const
