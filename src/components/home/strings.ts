// Los textos de la portada (AGENTS.md, Language). Los de su búsqueda van en
// hero-search-strings.ts, que es lo que viaja con su isla.
import type { ReactNode } from 'react'

// Los títulos, entradillas y frases que son de Torre (las de cada sección, los puntos de la
// guía de muestra, el bloque de Torre) están en «Portada e índices»
// (src/lib/site-copy/defaults.ts); aquí, lo que no es contenido y el dibujo de la guía.
export const homeStrings = {
  who: 'Torre',
  searchForm: 'Buscar una misión',
  searchHelp:
    'Escribe al menos 2 letras; las flechas recorren las misiones e Intro abre la elegida.',
  notice: {
    label: 'Aviso de Torre',
    close: 'Cerrar el aviso',
  },
  live: {
    label: 'Torre en directo',
    title: 'Torre está en directo',
    go: 'Ver',
    goMore: ' directo',
  },
  areas: {
    quests: 'Misiones y logros',
    /** Las cifras de las guías y los logros, y detrás la frase de Torre. */
    questsText: (
      guides: ReactNode,
      achievements: ReactNode,
      counts: { guides: number; achievements: number },
      text: string,
    ) => [
      guides,
      counts.guides === 1 ? ' misión en ' : ' misiones en ',
      achievements,
      counts.achievements === 1 ? ' logro.' : ' logros.',
      ` ${text}`,
    ],
    dofus: 'Guías de Dofus',
    checklists: 'Checklists',
    /** Tres pasos reales del checklist del Silvestre, para la tarjeta. */
    checklistsRows: [
      { n: 46, zone: 'Isla de Pandala:', quest: 'En nombre del arte', done: true },
      { n: 47, zone: 'Alineamiento Bontariano:', quest: 'misión 55', done: true },
      { n: 48, zone: 'Isla de Pandala:', quest: 'El festival del farol', done: false },
    ],
    planner: 'Planificador',
    plannerText: 'Elige varios Dofus y sale una sola ruta, con lo que se repite hecho una vez.',
    /** Las paradas de la ruta dibujada en la tarjeta. */
    plannerRoute: ['Isla de Pandala', 'Mazmorras juntas', 'Isla de Frigost'],
    games: 'Juegos',
    gamesText: 'Adivina el mapa y adivina el monstruo, con un reto nuevo cada día.',
    community: 'Comunidad',
    communityText: 'Encuentra grupo, cambia almas y habla con los demás.',
    classes: 'Clases',
    dungeons: 'Mazmorras',
  },
  lineup: {
    road: 'En qué paso consigues cada Dofus',
    stop: (name: string) => `${name}, paso`,
    steps: 'Así empieza',
    souls: 'Las primeras almas',
    open: 'Abrir la checklist',
    all: 'Ver todas las checklists',
    /** Cada checklist del reparto (lineup/cast.ts): qué es y por qué la presenta ese personaje. */
    cast: {
      'checklist-progresion': {
        name: 'Progresión',
        text: 'Del nivel 1 al 200 con todos los Dofus, paso a paso.',
        who: 'Ganymed te da la primera misión en Incarnam.',
      },
      'checklist-silvestre': {
        name: 'Dofus Silvestre',
        text: 'Todo el Mundo de los Doce con la guía de Sandglass.',
        who: 'La ruta termina con Silvosse.',
      },
      'checklist-todos-dofus': {
        name: 'Rush de todos los Dofus',
        text: 'Del Dofawa al Vulbis en una sola ruta.',
        who: 'Fallanster te manda a buscar los Dofus.',
      },
      'checklist-dofus-de-los-hielos': {
        name: 'Dofus de los Hielos',
        text: 'Los misterios de la isla de Frigost.',
        who: 'Al final te espera el Conde Kontatrás.',
      },
      'lista-ocre': {
        name: 'Dofus Ocre',
        text: 'Las almas de la eterna cosecha, una a una.',
        who: 'Otomai te pide las almas.',
      },
      'checklist-nebuloso': {
        name: 'Dofus Nebuloso',
        text: 'Con el Dofus de los Vigilantes por el camino.',
        who: 'En el Xelorium hablas con el dios Xelor.',
      },
    },
  },
  tour: {
    caption: 'Así se ve la guía de la misión Seis pies bajo tierra',
    guide: 'Seis pies bajo tierra',
    meta: ['Misión de Astrub - Nivel 20 - Empieza con ', 'Hupe Esse'],
    prerequisites: 'Prerrequisitos',
    prerequisite: 'Esto hace aguas',
    needs: 'Necesitarás',
    fight: 'Combate (solo)',
    rewards: 'Recompensas',
    xp: [' a ', ' XP'],
    kamas: ' kamas',
    items: ' objetos',
    step: ['Habla con ', 'Hupe Esse', ' para empezar la misión.'],
    shot: 'Captura del paso 1: el personaje recibe un paquete en una biblioteca de madera.',
    tipsTitle: 'Recomendaciones de Torre',
    tips: [
      'Intenta vencer primero al ',
      'Ramán',
      '. En mi opinión, es el más molesto, ya que pega de lejos y te puede quitar PA y stats.',
    ],
  },
  author: {
    portrait: 'El avatar de Torre: un chico con sombrero cónico y una sonrisa de oreja a oreja.',
    liveTitle: 'En directo ahora en Twitch',
    liveGo: 'Ver directo',
    channels: { twitch: ' · directos', kick: ' · directos', youtube: ' · vídeos' },
  },
}
