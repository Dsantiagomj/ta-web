// Los textos del aviso del tablero (DESIGN.md, Notice board), aparte: se bajan solo cuando hay uno, o
// con los avisos en vivo.
export const replyNoticeStrings = {
  label: 'Aviso del tablero',
  replied: (name: string) => `${name} te respondió`,
  added: (name: string) => `${name} te sumó al grupo`,
  addedHow: 'Ya vas en el grupo. Acuerden la hora en la conversación.',
  open: 'Abrir',
  later: 'Luego',
  below: 'Hay un mensaje nuevo más abajo.',
} as const
