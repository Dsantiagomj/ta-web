// Textos del panel para una misión de DofusDB (odd/tasks/panel-escritura.md, S8). De tú y sin
// jerga. Lo que se guarda no cambia: son rótulos y avisos.

export const gameDataStrings = {
  quest: {
    noteTitle: 'Todo esto lo trae DofusDB y se actualiza solo.',
    noteText:
      'Lo único que escribes tú es la corrección de abajo. No hace falta crear ni borrar misiones.',
    rawDetail: 'datos en bruto de DofusDB',
    rawStage: 'Datos en bruto de esta etapa',
    rawObjective: 'Datos en bruto de este objetivo',
    rawRewards: 'IDs de la recompensa',
  },
  says: {
    prefix: 'DofusDB dice:',
  },
  usage: {
    title: 'Dónde se usa',
    help: 'Las páginas que usan esta misión. Cada una abre su edición.',
    loading: 'Buscando dónde se usa…',
    none: 'Ninguna página la usa todavía',
    error: 'No se pudo comprobar dónde se usa. Recarga la página para reintentar.',
    untitled: 'Sin título',
    more: (n: number) => `y ${n} más`,
    groups: {
      checklists: 'Checklists',
      'quest-guides': 'Guías de misión',
      'achievement-pages': 'Páginas de logro',
    },
  },
} as const
