// De qué es cada bonus del Almanax. El juego trae decenas de nombres («Abundancia de pesca»,
// «Mayores retos») y ninguna agrupación. Gana la primera que casa con el nombre; un nombre que no
// dice nada («Condumio del bueno») se decide por lo que da. Código puro.
import { fold } from '@/lib/text/fold'

export const BONUS_GROUPS = [
  'xp',
  'botin',
  'retos',
  'recoleccion',
  'oficios',
  'misiones',
  'cria',
  'koliseo',
  'especial',
] as const
export type BonusGroup = (typeof BONUS_GROUPS)[number]

const BY_NAME: [RegExp, BonusGroup][] = [
  [/koliseo|kolichas/, 'koliseo'],
  [/mision|cofre del tesoro|bonta y brakmar/, 'misiones'],
  [/oficios|ingredientes|forjamagia|fabricacion|objetos de calidad|trituramiento/, 'oficios'],
  [/montura|mascota|cercado|generacion/, 'cria'],
  [/abundancia|recursos|naturaleza/, 'recoleccion'],
  [/\bretos?\b/, 'retos'],
  [/experiencia/, 'xp'],
  [/botin|recaudador|anomalias/, 'botin'],
]
const BY_TEXT = BY_NAME.filter(([, group]) => ['retos', 'xp', 'botin'].includes(group))

const match = (rules: typeof BY_NAME, text: string) =>
  rules.find(([pattern]) => pattern.test(fold(text)))?.[1]

export const bonusGroup = (type: string, bonus: string): BonusGroup =>
  match(BY_NAME, type) ?? match(BY_TEXT, bonus) ?? 'especial'
