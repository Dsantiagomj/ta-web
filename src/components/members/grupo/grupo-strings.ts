// Los textos de /grupo/<código> (PREM-7): la invitación a un grupo de checklist. Sin imports del
// servidor: los usan la tarjeta (servidor) y el formulario para entrar (cliente). Los de la
// checklist y su panel viven con ellos (`group-ui`).
export const grupoStrings = {
  metaTitle: 'Invitación a un grupo',
  title: (owner: string) => `${owner} te invita a hacer esta checklist en grupo`,
  count: (count: number, max: number) => `${count} de ${max} en el grupo`,
  facesLabel: 'Quién está en el grupo',
  open: {
    lead: 'Cada uno marca lo suyo y todos ven quién va por qué paso y a quién le falta cada uno. No necesitas Premium.',
    question: '¿Con qué personaje entras?',
    /** Con muchos personajes (JoinForm). */
    find: 'Buscar un personaje',
    findHint: 'Nombre, clase o servidor',
    notFound: 'No encontramos a nadie con ese nombre, clase o servidor.',
    note: 'El grupo verá el nombre del personaje, su cara y su avance en esta checklist. Nada más: ni tu correo ni tus otros personajes.',
    join: 'Unirme al grupo',
    joining: 'Entrando…',
    notNow: 'Ahora no',
  },
  signedOut: {
    lead: 'Para unirte necesitas una cuenta. Es gratis y no necesitas Premium.',
    signUp: 'Crear cuenta',
    signIn: 'Entrar',
    note: 'Después vuelves aquí y eliges con qué personaje entras. El enlace caduca en 7 días.',
  },
  noCharacter: {
    lead: 'Para unirte necesitas un personaje: el grupo verá su nombre, su cara y su avance. Créalo y vuelves aquí.',
    create: 'Crear mi personaje',
  },
  expired: {
    title: 'Este enlace caducó',
    lead: (owner: string) => `Los enlaces de invitación duran 7 días. Pídele a ${owner} uno nuevo.`,
    seeChecklist: 'Ver la checklist',
  },
  full: {
    title: 'El grupo está lleno',
    lead: (owner: string, max: number) =>
      `Un grupo tiene hasta ${max} personas. Si alguien sale, ${owner} te puede mandar otro enlace.`,
  },
  paused: {
    title: 'Ahora no se puede entrar',
    lead: (owner: string) =>
      `El grupo de ${owner} no acepta gente nueva por ahora. Quien ya está sigue igual. Prueba más tarde con el mismo enlace, mientras no caduque.`,
  },
  member: {
    title: 'Ya estás en este grupo',
    lead: 'Entraste con',
    tail: 'Lo ves todo en la checklist.',
    go: 'Ir a la checklist',
  },
  errors: {
    already_in_group: 'Ese personaje ya está en otro grupo de esta checklist. Prueba con otro.',
    profile_read_only:
      'Sin Premium solo puedes usar tu primer personaje. Prueba con ese o renueva Premium.',
    rate_limited: 'Demasiados intentos seguidos. Espera un momento y vuelve a probar.',
    other: 'No pudimos unirte al grupo. Inténtalo de nuevo.',
  },
} as const
