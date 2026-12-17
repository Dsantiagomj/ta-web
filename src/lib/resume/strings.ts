// Los textos de «Seguir donde ibas» (PREM-8; DESIGN.md, Resume card), aprobados con el
// prototipo seguir-donde-ibas, variante A (2026-12-17). Aquí y no en account-strings.ts, que
// cargan todas las páginas.
export const resumeStrings = {
  eyebrow: 'Seguir donde ibas',
  position: (n: number, total: number) => `Paso ${n} de ${total}`,
  step: (n: number, name: string) => `Paso ${n}: ${name}`,
  label: (title: string, position: string, when: string) =>
    `Seguir donde ibas: ${title}, ${position.toLowerCase()}, ${when.toLowerCase()}`,
} as const
