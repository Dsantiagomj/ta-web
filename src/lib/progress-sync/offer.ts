// UX-01: contestar el diálogo de importar («Importar lo seleccionado» o «No importar») lo apunta
// en la cuenta. Desde entonces ningún navegador vuelve a ofrecerlo solo (/api/me, `importOffered`).
export const IMPORT_OFFER_URL = '/api/progress/import-offer'

/** Avisa al servidor sin esperar: si no llega, el diálogo se ofrecerá otra vez en otro aparato. */
export function markImportOffered(): void {
  try {
    void fetch(IMPORT_OFFER_URL, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // Sin fetch no hay a quién avisar.
  }
}

/** Si /api/me dice que la cuenta ya contestó la oferta. */
export const importOffered = (me: unknown): boolean =>
  (me as { importOffered?: unknown } | null)?.importOffered === true
