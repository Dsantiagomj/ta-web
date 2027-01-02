// Los textos de la cabecera y el pie del sitio (AGENTS.md, Language). Los nombres y las frases
// de las secciones son de «Navegación» (src/lib/site-copy/defaults.ts).
export const siteShellStrings = {
  /** Las 19 clases, por su slug (Feca y Yopuka llevan un -1 en la web de siempre). */
  classes: {
    aniripsa: 'Aniripsa',
    anutrof: 'Anutrof',
    'feca-1': 'Feca',
    forjalanza: 'Forjalanza',
    hipermago: 'Hipermago',
    ocra: 'Ocra',
    osamodas: 'Osamodas',
    pandawa: 'Pandawa',
    sacrogrito: 'Sacrógrito',
    sadida: 'Sadida',
    selotrop: 'Selotrop',
    sram: 'Sram',
    steamer: 'Steamer',
    tymador: 'Tymador',
    uginak: 'Uginak',
    xelor: 'Xelor',
    'yopuka-1': 'Yopuka',
    zobal: 'Zobal',
    zurcarak: 'Zurcarák',
  },
  dungeons: {
    acuadomo: 'Acuadomo de Merkator',
    crocanteria: 'Crocantería',
    fundicion: 'Fundición de los waddictos',
    meno: 'Nave del Capitán Meno',
    nawidad: 'Nawidad',
    pikabeto: 'Pikabeto',
    kutulu: 'Templo de Kutulú',
    kao: 'Templo del Dios Kao',
  },
  socials: {
    twitch: 'Twitch',
    kick: 'Kick',
    youtube: 'YouTube',
    discord: 'Discord',
    kofi: 'Ko-fi',
  },
  /** Lo que lee un lector de pantalla tras el nombre de un Dofus que Torre aún no tiene escrito. */
  preparing: ' (en preparación)',
  /** Lo que lee un lector de pantalla tras una checklist que aún enlaza a Squarespace. */
  legacyChecklist: ' (en preparación: se abre en la web anterior)',
  legal: {
    notice: 'Aviso legal',
    terms: 'Términos de uso',
    cookies: 'Política de cookies',
    privacy: 'Política de privacidad',
  },
  skip: 'Saltar al contenido',
  brand: 'Torrente Arcano',
  brandTop: 'Torrente',
  brandAccent: 'Arcano',
  nav: 'Principal',
  currentSection: ' (sección actual)',
  menu: 'Menú',
  closeMenu: 'Cerrar el menú',
  search: 'Buscar',
  searchShortcut: 'Ctrl K',
  searchLabel: 'Buscar Ctrl K',
  /** Lo que lee un lector de pantalla tras un enlace que se abre en otra pestaña. */
  newTab: ' (se abre en otra pestaña)',
  /** El altavoz de la barra y su franja en el menú del móvil (scenes/News.tsx). */
  news: {
    title: 'Novedades',
    about: 'Lo último que añadimos a la web.',
    all: 'Ver todas las novedades',
    /** Lo que lee un lector de pantalla mientras hay algo que no vio. */
    fresh: ' (hay algo nuevo)',
  },
  /** Las escenas de la cabecera y las franjas del menú del móvil (scenes/). */
  scenes: {
    /** El enlace a la página de cada sección, junto a su nombre. */
    go: {
      misiones: 'Ver todas las misiones',
      dofus: 'Ver todas las guías',
      checklists: 'Ver todas las checklists',
      comunidad: 'Entrar al Discord',
      almanax: 'Abrir el Almanax',
    },
    /** En su miniatura el nombre de la portada no cabe en una línea. */
    zones: { 'dimensiones-divinas': 'Dimensiones' } as Record<string, string>,
    signUp: 'Crear cuenta gratis',
    signIn: 'Entrar',
  },
  // Los textos del pie que son de Torre (su frase, los directos, Discord, Ko-fi y el aviso)
  // están en «Ajustes del sitio» (src/lib/site-copy/defaults.ts); aquí, los rótulos.
  footer: {
    title: '¿A dónde vas ahora?',
    /** Las cartas del pie (hand/cards.ts); las de una sección llevan el nombre que le da Torre. */
    cards: {
      misiones: 'Zona por zona.',
      dofus: 'Cómo conseguir cada uno.',
      checklists: 'Tus misiones en orden.',
      almanax: 'La ofrenda de hoy.',
      clases: 'La guía de cada una.',
      mazmorras: 'Jefe por jefe.',
    },
    torre: 'Torre',
    premium: 'Premium',
    news: 'Novedades',
    up: 'Volver arriba',
    legal: 'Legal',
    copyright: (year: number, name: string) => `© ${year} ${name}`,
    /** La tarjeta de Torre mientras está en directo (footer-live.ts). */
    live: {
      title: 'Torre está en directo',
      watch: 'Míralo en Twitch.',
    },
  },
}

/** De dónde salen los datos y los iconos del juego, en el pie. Aparte: la cabecera no lo descarga. */
export const gameDataCredit = {
  text: 'Datos e iconos del juego, a través de',
  source: { name: 'dofusdude', href: 'https://github.com/dofusdude' },
}
