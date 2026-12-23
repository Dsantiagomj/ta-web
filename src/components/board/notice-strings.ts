// Los textos del aviso de respuestas (DESIGN.md, Notice board), aparte: se baja solo cuando hay una.
export const replyNoticeStrings = {
  label: 'Respuesta nueva en el tablero',
  replied: (name: string) => `${name} te respondió`,
  open: 'Abrir',
  later: 'Luego',
} as const
