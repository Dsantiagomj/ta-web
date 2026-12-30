// Los textos de lo que pinta achievement-progress.ts (Premium): bajan solo con su trozo.

import { formatAmount } from '@/lib/guides/display'

export const achievementProgressStrings = {
  // ---------- sobre la lista ----------
  markAll: 'Marcar todas',
  allDone: 'Todas hechas',
  hideDone: 'Ocultar las hechas',
  /** Con lo hecho escondido y todas hechas. */
  allHidden: 'Ya no queda ninguna por hacer.',

  // ---------- la cabecera ----------
  begin: 'Empezar',
  resume: (position: string) => `Seguir con la misión ${position}`,
  nextAchievement: 'Ir al siguiente logro',

  // ---------- una misión, con todo el equipo ----------
  rowDone: 'Todos',
  rowMissing: (n: number) => (n === 1 ? 'Falta 1' : `Faltan ${n}`),
  rowLabel: (quest: string, names: string[], total: number) =>
    `«${quest}»: ${
      names.length === 0
        ? 'todos la hicieron'
        : names.length === 1
          ? `falta ${names[0]}`
          : `faltan ${names.length} de ${total}`
    }. Ver quién`,
  menuLabel: (quest: string) => `Quién hizo «${quest}»`,
  markRow: (quest: string, who: string | null) =>
    `Marcar «${quest}» como hecha${who ? ` con ${who}` : ''}`,
  unmarkRow: (quest: string, who: string | null) =>
    `Desmarcar «${quest}»${who ? ` con ${who}` : ''}`,
  /** Para quién quedó marcada, en el aviso. */
  many: (n: number, total: number) => (n === total ? 'todo el equipo' : `${n} personajes`),
  markRowTeam: (quest: string) => `Marcar «${quest}» para los que faltan`,
  unmarkRowTeam: (quest: string) => `Desmarcar «${quest}» para todos`,
  /** Lo que va antes del logro, si ya está hecho. */
  before: 'hecha',

  // ---------- lo que falta por reunir ----------
  leftNone: 'No te falta nada para este logro.',
  leftAll: (who: string) => `Todo lo que necesita ${who}.`,
  left: (who: string) => `Lo que le falta a ${who}.`,
  leftTeam: (server: string) => `Lo que les falta a tus personajes de ${server}, sumado.`,
  amount: formatAmount,
} as const
