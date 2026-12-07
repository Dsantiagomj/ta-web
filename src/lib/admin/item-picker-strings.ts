// Textos del selector de objetos de DofusDB del panel (src/components/admin/item-picker) y los
// errores de sus endpoints. Escritos para Torre, de tú y sin jerga. Un segundo idioma sería
// traducir este módulo.

export const itemPickerStrings = {
  /** El botón bajo cada campo de objeto. */
  button: 'Buscar en DofusDB',
  title: 'Buscar un objeto de DofusDB',
  description: 'Escribe su nombre en español. Al elegirlo se guarda en la web, con su icono.',
  close: 'Cerrar',
  searchLabel: 'Nombre del objeto',
  searchPlaceholder: 'Piel de Rojiva',
  results: 'Objetos de DofusDB',
  /** Antes de las letras necesarias. */
  hint: 'Escribe al menos 3 letras.',
  loading: 'Buscando…',
  empty: 'DofusDB no tiene ningún objeto con ese nombre.',
  /** DofusDB llegó con la página llena: quizá falte el que busca. */
  more: 'Hay más objetos con ese nombre: escribe más para afinar.',
  error: 'No se pudo buscar. Prueba otra vez.',
  saving: 'Guardando…',
  saveError: 'No se pudo traer el objeto. Prueba otra vez.',
  stored: 'Ya está',
  level: (level: number) => `Nivel ${level}`,
  hintPick: '↵ elegir',
  hintMove: '↑↓ moverte',
  hintClose: 'Esc cerrar',
  errors: {
    signIn: 'Inicia sesión en el panel.',
    invalid: 'La búsqueda no es válida.',
    dofusDbDown: 'DofusDB no responde. Prueba otra vez en un momento.',
    notFound: 'DofusDB no tiene ese objeto.',
    importFailed: 'No se pudo guardar el objeto. Prueba otra vez.',
  },
} as const
