// Los textos de las guías sin conexión (PREM-14) que pinta el código de src/lib/offline.
export const offlineStrings = {
  stripLead: 'Sin conexión.',
  /** La fila del menú de la cuenta: aquí y no en account-strings.ts, que cargan todas las páginas. */
  menuRow: 'Guías guardadas',
  /** El punto del avatar y de esa fila (PREM-13), para quien no lo ve. */
  updatedLabel: 'Torre actualizó guías que guardaste',
  stripBody:
    'Estás leyendo la copia que guardaste. Se actualiza sola cuando vuelvas a tener internet.',
} as const
