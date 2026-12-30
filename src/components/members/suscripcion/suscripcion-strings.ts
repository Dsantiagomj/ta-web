import { PREMIUM_PROFILE_LIMIT } from '@/lib/members/client/character'

// Los textos de «Suscripción». Nada dice cómo se consiguió Premium: solo el plan y lo que da.
export const suscripcionStrings = {
  title: 'Tu plan',
  free: {
    name: 'Gratis',
    tag: 'Tu plan actual',
    line: 'Premium llega muy pronto: más personajes, todos tus dispositivos, sin anuncios y mucho más.',
    supported:
      'Con Premium tienes más personajes, todos tus dispositivos, la web sin anuncios y mucho más.',
    cta: 'Ver Premium',
    more: 'Lo que abre Premium',
  },
  lapsed: {
    name: 'Gratis',
    tag: 'Premium terminado',
    line: 'Tu progreso sigue guardado. Al volver, recuperas el control de todos tus personajes.',
    supported:
      'Tu progreso sigue guardado. Al volver, recuperas el control de todos tus personajes.',
    cta: 'Volver a Premium',
    more: 'Lo que abre Premium',
  },
  premium: { name: 'Premium', tag: 'Activo', more: 'Lo que ya es tuyo' },
  facts: { characters: 'Personajes', devices: 'Dispositivos a la vez', ads: 'Anuncios' },
  values: {
    one: '1',
    upToCharacters: `Hasta ${PREMIUM_PROFILE_LIMIT}`,
    readOnly: 'Los extra se ven, no se editan',
    allDevices: 'Todos',
    yes: 'Sí',
    none: 'Ninguno',
  },
  withPremium: ', con Premium: ',
  all: 'Ver todo lo que incluye',
} as const
