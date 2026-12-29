// Los textos del calendario y de la ventana de un día, que llegan con su archivo: no pesan al
// cargar la página.
import { almanaxStrings, number } from './strings'

export const calendarStrings = {
  title: 'Calendario',
  hint: 'Elige un día para ver su bonus y su ofrenda.',
  /** El buscador queda debajo del calendario. */
  below: '¿Esperas un bonus? Búscalo aquí abajo',
  copy: (item: string, date: string) => `${almanaxStrings.copy} ${item}, ${date}`,
  pick: (date: string) => `En tu lista: ${date}`,
  previous: 'Mes anterior',
  next: 'Mes siguiente',
  weekdays: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  failed: 'No se pudo cargar este mes.',
  retry: 'Probar de nuevo',
} as const

export const dayStrings = {
  offering: 'Ofrenda',
  kamas: (kamas: number) => `Hasta ${number(kamas)} kamas`,
  previous: 'Día anterior',
  next: 'Día siguiente',
  close: 'Cerrar',
  failed: 'No se pudo cargar este día.',
  /** Su mes llegó sin él. */
  missing: 'No tenemos los datos de este día.',
} as const
