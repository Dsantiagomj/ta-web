// Textos del selector de objetos del panel (src/components/admin/item-picker) y los errores de
// sus endpoints. Escritos para Torre, de tú y sin jerga. Un segundo idioma sería traducir este
// módulo.

export const itemPickerStrings = {
  /** El botón bajo cada campo de objeto. */
  button: 'Buscar un objeto',
  title: 'Buscar un objeto del juego',
  description: 'Escribe su nombre en español. Al elegirlo, su icono se guarda en la web.',
  close: 'Cerrar',
  searchLabel: 'Nombre del objeto',
  searchPlaceholder: 'Piel de Rojiva',
  results: 'Objetos del juego',
  /** Antes de las letras necesarias. */
  hint: 'Escribe al menos 3 letras.',
  loading: 'Buscando…',
  empty:
    'Ningún objeto se llama así. Si acaba de salir en el juego, llega con el refresco de datos semanal.',
  /** Hay más de los que se enseñan. */
  more: 'Hay más objetos con ese nombre: escribe más para afinar.',
  error: 'No se pudo buscar. Prueba otra vez.',
  saving: 'Guardando…',
  saveError: 'No se pudo elegir el objeto. Prueba otra vez.',
  level: (level: number) => `Nivel ${level}`,
  hintPick: '↵ elegir',
  hintMove: '↑↓ moverte',
  hintClose: 'Esc cerrar',
  errors: {
    signIn: 'Inicia sesión en el panel.',
    invalid: 'La búsqueda no es válida.',
    searchFailed: 'No se pudo buscar. Prueba otra vez en un momento.',
    notFound: 'Ese objeto ya no existe.',
    pickFailed: 'No se pudo elegir el objeto. Prueba otra vez.',
  },
} as const
