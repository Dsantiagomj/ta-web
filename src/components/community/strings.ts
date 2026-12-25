// Los textos de /tablero y /intercambios para quien no tiene cuenta (DESIGN.md, Community landings),
// copiados del prototipo aprobado el 2026-12-25. Los del ejemplo van con sus datos.
export const communityStrings = {
  sample: 'Ejemplo',
  signUp: 'Crear cuenta gratis',
  signIn: 'Entrar',
  how: 'Cómo funciona',
  can: 'Qué puedes hacer',
  free: 'Con cuenta gratis',
  premium: 'Con Premium, además',
  seePremium: 'Ver Premium',
  board: {
    sample: {
      label: 'Ejemplo del tablero',
      note: 'Los personajes y los anuncios son inventados. Toca un anuncio para ver su conversación.',
      group: 'El grupo se llena aquí mismo',
    },
    steps: [
      ['Mira quién busca', 'Filtra por servidor y por mazmorra, misión o paso.'],
      ['Escríbele', 'La conversación queda en el anuncio. No hace falta coincidir en línea.'],
      ['Entra al grupo', 'Quien publicó te suma y ves quién va.'],
    ],
    free: [
      'Ver todos los anuncios',
      'Responder y pedir unirte a un grupo',
      'Recibir un aviso cuando te contesten',
    ],
    premium: [
      'Publicar tus propios anuncios',
      'Renovarlos para que sigan a la vista',
      'Decidir quién entra en tu grupo',
    ],
    end: ['Encuentra grupo hoy', 'La cuenta es gratis y tu progreso se guarda con ella.'],
    other: '¿Buscas archimonstruos?',
  },
  trades: {
    sample: {
      label: 'Ejemplo de los intercambios',
      note: 'Los personajes y las ofertas son inventados. Toca una persona para ver el cambio.',
      with: (name: string) => `Cambio con ${name.toLowerCase()}`,
      server: 'Los dos juegan en el mismo servidor',
      spare: 'Te sobra',
    },
    steps: [
      ['Marca tus almas', 'Usa la lista del Dofus Ocre. Con ella sabemos cuáles te faltan.'],
      ['Mira con quién encajas', 'Sale la gente de tu servidor que tiene lo que buscas.'],
      [
        'Haz una oferta',
        'La otra persona acepta o propone otra. El cambio se hace dentro del juego.',
      ],
    ],
    free: [
      'Ver quién tiene las almas que te faltan',
      'Proponer un cambio a cualquiera',
      'Aceptar o cambiar las ofertas que te lleguen',
    ],
    premium: [
      'Ofrecer tus almas repetidas',
      'Salir en la lista para que te hagan ofertas',
      'Ver primero a quién le faltan las tuyas',
    ],
    end: ['Termina tu Ocre con ayuda', 'La cuenta es gratis y tu lista se guarda con ella.'],
    other: '¿Te falta gente para un jefe?',
  },
} as const
