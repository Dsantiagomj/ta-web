// Los textos del contador de almas del Ocre (PREM-6; DESIGN.md, Souls checklist, Counter): bajan con
// souls-counter.ts, no con el progreso de las demás checklists.
export const counterStrings = {
  group: (name: string) => `Piedras de ${name}`,
  less: (name: string) => `Una piedra menos de ${name}`,
  more: (name: string) => `Una piedra más de ${name}`,
  /** Lo que se lee del «×3» de quien dejó de ser Premium. */
  stones: (n: number) => `${n} piedras`,
  times: (n: number) => `×${n}`,
  /** La línea de la cuenta gratis, antes de «Ver Premium»: el contador y la vista por región. */
  lock: 'Con Premium llevas la cuenta de cuántas almas tienes de cada una y las ves por región.',
  /** La línea de quien pulsa «Por región» sin Premium (sin cuenta, o con algo contado). */
  regionLock: 'La vista por región es de Premium.',
  seePremium: 'Ver Premium',
}
