// Los textos de «Checklists en grupo» (PREM-7; DESIGN.md, Checklists en grupo): la capa que
// group-ui.ts pinta sobre la página de una checklist. Todo lo que se lee va aquí, en un solo
// módulo, para que un segundo idioma sea traducir y no reescribir.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const groupStrings = {
  button: {
    make: 'Hacer en grupo',
    group: 'Grupo',
    /** El nombre accesible del botón cuando hay grupo. */
    label: (count: number) => `Grupo de esta checklist: ${plural(count, 'persona', 'personas')}`,
  },
  close: 'Cerrar',
  panel: {
    title: 'Grupo de esta checklist',
    count: (n: number, max: number) => `${n} de ${max}`,
  },
  locked: {
    title: 'Los grupos son de Premium',
    text: 'Con Premium creas un grupo para esta checklist e invitas hasta 7 amigos. Ellos no necesitan Premium: cada uno marca lo suyo y todos ven cómo va el resto.',
    cta: 'Ver Premium',
    invited: '¿Te invitaron? Abre el enlace que te mandaron; para entrar basta una cuenta gratis.',
  },
  create: {
    title: 'Hacer esta checklist en grupo',
    text: 'Invita hasta 7 amigos. Cada uno marca lo suyo y todos ven quién va por qué paso y a quién le falta cada uno. Tus amigos no necesitan Premium.',
    with: 'Entras con',
    privacy: 'El grupo solo ve el nombre de tu personaje, su cara y tu avance en esta checklist.',
    submit: 'Crear el grupo',
  },
  created: {
    title: 'Grupo creado',
    text: 'Manda este enlace a tus amigos. Cuando entren, aparecen aquí.',
    done: 'Listo',
  },
  paused: {
    warning:
      'Tu Premium terminó. El grupo sigue funcionando, pero nadie nuevo puede entrar hasta que vuelvas.',
    invite: 'Para que entre alguien nuevo, vuelve a Premium. Quien ya está sigue igual.',
    cta: 'Volver a Premium',
  },
  member: {
    you: 'Tú',
    owner: 'Creó el grupo',
    step: (n: number) => `va por el paso ${n}`,
    finished: 'terminó la checklist',
    kick: 'Sacar',
    kickLabel: (name: string) => `Sacar a ${name} del grupo`,
    percent: (value: number) => `${value} %`,
  },
  invite: {
    title: 'Invitar',
    copy: 'Copiar',
    copied: 'Copiado',
    link: 'Enlace de invitación',
    expires: (ms: number) => {
      if (ms <= 0) return 'El enlace ya caducó.'
      const hours = Math.ceil(ms / 3_600_000)
      if (hours < 24) return `Caduca en ${plural(hours, 'hora', 'horas')}.`
      return `Caduca en ${plural(Math.ceil(hours / 24), 'día', 'días')}.`
    },
    needsAccount: 'Quien lo abra necesita una cuenta; gratis vale.',
    renew: 'Cambiar el enlace',
    onlyOwner: (name: string) => `Solo ${name} puede invitar a alguien más.`,
    full: (max: number) =>
      `El grupo está lleno (${max} de ${max}). Si alguien sale, puedes invitar a otro.`,
  },
  ask: {
    group: 'Confirmar',
    cancel: 'Cancelar',
    kick: (name: string) =>
      `¿Sacar a ${name} del grupo? Su progreso no se borra; solo deja de verse aquí.`,
    leave: (owner: string) =>
      `¿Salir del grupo? Tu progreso no se borra. Para volver, ${owner} te tiene que invitar otra vez.`,
    delete:
      '¿Borrar el grupo? Nadie pierde su progreso; solo dejan de verse entre ustedes y el enlace deja de servir.',
    leaveYes: 'Salir',
    deleteYes: 'Borrar el grupo',
  },
  foot: { leave: 'Salir del grupo', delete: 'Borrar el grupo' },
  toast: {
    copied: (expires: string) => `Enlace copiado. ${expires}`,
    copyFailed: 'No se pudo copiar. El enlace ya está seleccionado: cópialo a mano.',
    renewed: 'Enlace nuevo. El anterior ya no sirve.',
    left: 'Saliste del grupo. Tu progreso sigue igual.',
    deleted: 'Borraste el grupo. Nadie perdió su progreso.',
    kicked: (name: string) => `${name} ya no está en el grupo.`,
  },
  /** Lo que sale en el panel cuando el servidor no deja o no responde. */
  errors: {
    premium_required: 'Hace falta Premium para esto.',
    profile_read_only: 'Sin Premium no puedes crear grupos con este personaje.',
    already_in_group: 'Este personaje ya está en un grupo de esta checklist.',
    not_found: 'Este grupo ya no existe. Se actualiza la lista.',
    rate: 'Demasiadas peticiones. Espera un momento e inténtalo otra vez.',
    load: 'No se pudo leer el grupo. Inténtalo otra vez.',
    other: 'No se pudo hacer. Inténtalo otra vez.',
  },
  strip: { title: 'En el grupo', percent: (value: number) => `${value} %` },
  only: 'Falta alguien del grupo',
  onlyEmpty: 'Todo el grupo hizo todos los pasos.',
  row: {
    label: (n: number, done: number, total: number, missing: string[]) =>
      `Paso ${n}: lo hicieron ${done} de ${total}${missing.length ? `; falta ${missing.join(', ')}` : ''}`,
    more: (n: number) => `+${n}`,
  },
  pop: {
    title: (n: number, label: string) => `Paso ${n} · ${label}`,
    you: '(tú)',
    did: 'Lo hizo',
    next: (n: number) => `Va por el ${n}`,
    finished: 'Terminó',
    note: 'Cada uno marca lo suyo en su cuenta.',
  },
  detail: {
    title: 'En el grupo',
    did: 'lo hizo',
    missing: ': le falta',
    all: 'Todos lo hicieron',
  },
} as const
