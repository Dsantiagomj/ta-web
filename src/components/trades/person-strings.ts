// Los textos de preguntar antes de hacer algo, de reportar y de bloquear (DESIGN.md, Soul trades): los
// usan el formulario y un cambio abierto.
export const personStrings = {
  ask: { label: 'Confirmar', back: 'Volver' },
  menu: {
    label: (what: string) => `Más opciones: ${what}`,
    message: (name: string) => `mensaje de ${name}`,
    report: 'Reportar',
    reported: 'Ya lo reportaste',
    block: (name: string) => `Bloquear a ${name}`,
  },
  block: {
    ask: (name: string) =>
      `¿Bloquear a ${name}? No verán las almas del otro ni podrán escribirse. Si tienen un cambio abierto, se cancela. No se lo decimos.`,
    /** Quien ya confirmó: después no podrá deshacerlo. */
    keeps:
      'Tu lista del Ocre se queda como al confirmar: si no hicieron el cambio, vuelve y pulsa antes «Deshacer».',
    yes: 'Bloquear',
    done: (name: string) => `Bloqueaste a ${name}. Lo puedes deshacer en Mi cuenta.`,
  },
  report: {
    person: (name: string) => `Reportar a ${name}`,
    message: 'Reportar mensaje',
    // En un cambio solo hay dos personas: no se promete que no se sepa quién reportó.
    hint: (name: string) =>
      `Torre lo verá en el panel. No le avisamos a ${name}, pero podría deducir que fuiste tú.`,
    cheat: 'Engaña en los cambios',
    thanks: 'Gracias. Torre lo verá en el panel.',
    unopened: 'No se pudo abrir. Prueba otra vez.',
    limit: 'Has reportado mucho en la última hora. Prueba más tarde.',
  },
} as const
