// Textos del botón de cuenta de la cabecera (DESIGN.md, Header account button).
export const accountStrings = {
  signIn: 'Entrar',
  /** El nombre accesible del botón de un miembro: «Tu cuenta: Mariana» (y «, Premium»). */
  label: (name: string, premium: boolean) => `Tu cuenta: ${name}${premium ? ', Premium' : ''}`,
  plans: {
    free: 'Cuenta gratis',
    premium: 'Premium',
    lapsed: 'Premium terminado',
  },
  links: [
    { label: 'Perfil', href: '/cuenta/perfil' },
    { label: 'Personajes', href: '/cuenta/personajes' },
    { label: 'Suscripción', href: '/cuenta/suscripcion' },
  ],
  /** Lo que se ofrece según el plan; nada si ya es Premium. */
  upsell: {
    free: { label: 'Hazte Premium', href: '/premium' },
    lapsed: { label: 'Volver a Premium', href: '/premium' },
  },
  signOut: 'Cerrar sesión',
  signOutFailed: 'No pudimos guardar tu progreso. Revisa tu conexión e inténtalo otra vez.',
  /** La línea de aceptación del registro (DESIGN.md, Sign-up form); los trozos enlazados van aparte. */
  consent: {
    before: 'Tengo al menos 14 años y acepto ',
    terms: 'los términos',
    between: ' y ',
    privacy: 'la política de privacidad',
    after: '.',
  },
} as const
