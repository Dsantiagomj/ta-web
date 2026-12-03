// Los textos del panel de las páginas sueltas, de clase y de mazmorra (odd/tasks/panel-escritura
// .md, S7): las pestañas con su línea de ayuda, las vistas previas y la tarjeta de arriba.

export const pageAdminStrings = {
  /** El primer paso de las migas. */
  home: 'Inicio',
  tabs: {
    content: 'Contenido',
    contentHelp: 'El título y el texto, de arriba abajo.',
    where: 'Dónde va',
    whereHelp: 'Bajo qué página sale en las migas y cuál es su dirección.',
    whereSection: 'Su dirección y si sale en el menú.',
    seo: 'En Google',
    seoHelp: 'Así sale en los resultados de búsqueda. Lo que dejes vacío se rellena solo.',
  },
  seo: {
    label: 'En Google',
    metaTitle: 'Título en Google',
    metaTitleHelp: 'Opcional. Vacío: se usa el título de la página.',
    metaDescription: 'Descripción en Google',
    metaDescriptionHelp:
      'Opcional, hasta 160 caracteres. Vacío: se usa el principio del texto de la página.',
  },
  search: {
    label: 'Así sale en Google',
    emptyTitle: 'El título de la página',
    emptyDescription: 'Sin descripción: Google usará el principio del texto de la página.',
  },
  where: {
    label: 'Así se verá',
    breadcrumb: 'Migas de pan',
    address: 'Dirección',
    noAddress: 'Escribe la dirección para verla aquí.',
    untitled: 'Esta página',
    parentHidden:
      'La página superior aún no está Publicada: no sale en las migas hasta que lo esté.',
    menu: 'En el menú',
    menuShown: (name: string) => `Sale como «${name}».`,
    menuHidden: 'No sale en la lista del menú.',
  },
  parent: {
    label: 'Va dentro de',
    help:
      'Opcional. La página bajo la que cuelga: sale en las migas encima del título, como ' +
      '«Emotes» sobre un emote, si esa está Publicada. No cambia la dirección.',
  },
  technicalDetail: 'enlace antiguo',
  context: {
    label: 'Qué es y dónde se ve',
    page: {
      kind: 'Página suelta',
      where:
        'Un emote, cómo llegar a un sitio o un texto legal: una página con su propia dirección.',
    },
    classPage: {
      kind: 'Clase',
      where:
        'Sus builds y, si quieres, una guía. Su página en esta web llega más adelante: de ' +
        'momento el menú lleva a Squarespace.',
    },
    dungeonPage: {
      kind: 'Mazmorra',
      where:
        'Los monstruos, el jefe y las recomendaciones. Su página en esta web llega más ' +
        'adelante: de momento el menú lleva a Squarespace.',
    },
  },
} as const
