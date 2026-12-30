/** El código de Postgres de un error, aunque Drizzle lo envuelva; o el nombre del error. */
function reasonOf(error: unknown): string {
  for (let current = error; typeof current === 'object' && current !== null;) {
    const { code, cause } = current as { code?: unknown; cause?: unknown }
    if (typeof code === 'string') return code
    current = cause
  }
  return error instanceof Error ? error.name : 'Error'
}

/** Un error nuevo para Sentry, sin la causa: el de Drizzle lleva los valores de la consulta. */
export const withoutValues = (what: string, error: unknown): Error =>
  new Error(`${what} (${reasonOf(error)})`)
