import type { ModePreference } from '@/lib/theme/theme'

// Los textos de Apariencia en Perfil (S7).
export const appearanceStrings = {
  heading: 'Apariencia',
  modeLegend: 'Modo',
  modes: { light: 'Claro', dark: 'Oscuro', system: 'Sistema' } satisfies Record<
    ModePreference,
    string
  >,
  modeHint: 'Sistema sigue a tu dispositivo: claro de día y oscuro de noche si así lo tienes.',
  themeLegend: 'Tema',
  themeHint:
    'El tema cambia los colores de la web y decora tu merkasako. El modo y el tema se guardan en este dispositivo, como en el menú de tu cuenta.',
} as const
