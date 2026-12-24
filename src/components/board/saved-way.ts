import { readText, sessionStore } from '@/lib/browser-storage/storage'

/**
 * Si esta página puede ser a la que se vuelve desde una página en grande (return-way.ts). Aparte, para
 * que los botones de las páginas pregunten sin traer el resto, que baja solo cuando hay vuelta.
 */
export const hasSavedWay = (key: string): boolean => readText(sessionStore(), key) != null
