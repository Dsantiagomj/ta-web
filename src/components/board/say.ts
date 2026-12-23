/**
 * El aviso de la web (src/components/ui/toast.ts), traído solo al avisar: la página del tablero va
 * al límite de sus 20 KB propios (tests/e2e/cuentas-tablero.spec.ts).
 */
export const say = (text: string): void =>
  void import('@/components/ui/toast').then(
    ({ showToast }) => showToast(text),
    () => {},
  )
