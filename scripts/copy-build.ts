// Copia el build de Next (.next) a otra carpeta para arrancar un segundo servidor con otro
// entorno (la suite E2E, con Umami encendido: tests/e2e/app-server.ts). Las páginas públicas se
// guardan en disco al pedirlas (ISR, .next/server/route-cache) con el entorno con el que se
// generaron: si el segundo servidor leyera las del primero, vería páginas sin Umami. Así que la
// copia lleva el build tal como lo dejó `next build` y ni esas páginas ni la caché de
// compilación.
import { cpSync, rmSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Lo que no pasa a la copia, relativo al build. */
const SKIPPED = new Set(['cache', 'server/route-cache'])

export function copyBuild(from: string, to: string): void {
  rmSync(to, { recursive: true, force: true })
  cpSync(from, to, {
    recursive: true,
    filter: (source) => !SKIPPED.has(relative(from, source).split('\\').join('/')),
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  copyBuild(process.argv[2] ?? '.next', process.argv[3] ?? '.next-analytics')
}
