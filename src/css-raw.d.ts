/** Una hoja como texto (next.config.ts, turbopack.rules). */
declare module '*.pcss?raw' {
  const sheet: string
  export default sheet
}
