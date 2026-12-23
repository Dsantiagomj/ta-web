// Los textos del aviso del tablero (DESIGN.md, Notice board), aparte: se baja solo cuando hay uno.
export const replyNoticeStrings = {
  label: 'Aviso del tablero',
  replied: (name: string) => `${name} te respondió`,
  added: (name: string) => `${name} te sumó al grupo`,
  addedHow: 'Ya vas en el grupo. Acuerden la hora en la conversación.',
  open: 'Abrir',
  later: 'Luego',
} as const
