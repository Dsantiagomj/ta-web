// Lo que dicen los ajustes de dentro del paso (DESIGN.md, Checklist settings): bajan con
// step-settings.ts, no con el progreso.
export const stepSettingsStrings = {
  owned: (n: number, all: boolean) =>
    all
      ? 'Ya tienes todo lo de este paso.'
      : `Ya tienes ${n} ${n === 1 ? 'objeto' : 'objetos'} más de este paso.`,
  optional: (n: number) =>
    n === 1 ? '1 misión opcional oculta.' : `${n} misiones opcionales ocultas.`,
  show: 'Mostrar',
  hide: 'Ocultar',
  objectives: 'Ver objetivos',
  hideObjectives: 'Ocultar objetivos',
  objectivesOf: (text: string, quest: string) => `${text} de «${quest}»`,
}
