/** La dirección del Almanax. */
export const ALMANAX_PATH = '/almanax'

/** Los días de un mes, para el calendario. */
export const almanaxMonthUrl = (month: string) => `/api/almanax/${month}`

/** Todos los días que se saben, para el buscador de bonus. */
export const ALMANAX_YEAR_URL = '/api/almanax/anio'
