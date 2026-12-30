// Lo que comparten el script del viaje (travel-script.ts), que va en la página, y las islas que lo
// esperan: aparte, para que el script no viaje también con ellas.

/** El id del script del viaje: la primera pintura de una página de Dofus espera a que esté leído. */
export const TRAVEL_ID = 'viaje'
/** En <html> mientras dura el viaje; al acabar, el evento avisa a las islas. */
export const TRAVEL_ATTRIBUTE = 'data-travel'
export const TRAVEL_END = 'dofus-travel-end'
