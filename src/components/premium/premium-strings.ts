// Los textos de /premium, copiados del prototipo premium-bloqueos. Ni una palabra sobre cobros
// ni sobre cómo se concedió Premium: todavía no se puede pagar y la página es la misma para todos.
export const premiumStrings = {
  // Lo que enseñan los buscadores y la vista previa al compartir.
  seo: {
    title: 'Premium de Torrente Arcano',
    description:
      'Qué tendrá Premium: más personajes, todos tus dispositivos, la web sin anuncios y herramientas para avanzar más rápido. Las guías siguen siendo gratis.',
  },
  eyebrow: 'Torrente Arcano',
  title: 'Premium',
  lead: 'Más personajes, todos tus dispositivos, la web sin anuncios y herramientas para avanzar más rápido. Y una forma de apoyar el trabajo de Torre. Todo lo que ya usas sigue siendo gratis.',
  soon: {
    title: 'Muy pronto',
    tag: 'Próximamente',
    text: 'Premium está por llegar. El día que abra lo anunciamos en Discord y podrás activarlo desde esta página.',
    cta: 'Unirme al Discord',
  },
  compare: {
    title: 'Gratis y Premium',
    label: 'Qué tiene cada plan',
    free: 'Gratis',
    premium: 'Premium',
    included: 'Incluido',
  },
  includes: {
    title: 'Qué incluye',
    profiles: {
      title: 'Un perfil por cada personaje',
      text: 'Crea un perfil para cada personaje que juegas. Cada uno guarda su propio progreso, sin mezclarse con el de los demás.',
    },
    anywhere: {
      title: 'Entra donde quieras',
      text: 'En el computador, el celular y la tablet a la vez. Nadie te cierra la sesión.',
    },
  },
  devices: {
    title: (n: number) => `Con la cuenta gratis, tu sesión abierta en ${n} dispositivos`,
    text: 'Si entras en un tercero, cerramos la sesión del más antiguo. Lo que marcaste allí y aún no se había guardado se queda en ese navegador: solo se sube si vuelves a entrar en él.',
  },
  free: {
    title: 'Sigue siendo gratis',
    items: [
      'Todas las guías, completas.',
      'Las checklists, con tu progreso guardado en tu cuenta.',
      'Comentar en las guías.',
    ],
  },
  faq: {
    title: 'Preguntas',
    items: [
      {
        q: '¿Cuándo abre Premium?',
        a: 'Muy pronto. Lo anunciamos en Discord y en esta página el día que abra.',
      },
      {
        q: '¿Qué pasa con mis personajes si dejo Premium?',
        a: 'No se borra ninguno. El primero que creaste sigue como siempre. Los demás se pueden ver, pero no editar ni guardar progreso, hasta que vuelvas a Premium.',
      },
      {
        q: '¿Pierdo algo si me quedo en la cuenta gratis?',
        a: 'No. Tu personaje y tu progreso siguen en tu cuenta. Solo cuenta el límite de dispositivos de arriba.',
      },
    ],
  },
} as const
