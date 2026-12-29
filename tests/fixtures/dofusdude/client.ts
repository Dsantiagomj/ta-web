import type { DofusdudeClient, GameFile } from '@/lib/dofusdude/release'

import almanax from './almanax.json'
import release from './release.json'

type Row = Record<string, unknown> & { class: string }
export type Release = Record<Exclude<GameFile, 'es' | 'MAPPED_ALMANAX'>, Row[]> & {
  es: Record<string, string>
}

/**
 * Filas de verdad de la versión 3.8.4.9, solo con los campos que lee el refresco: seis misiones
 * con todo lo que nombran (La bendición de Viti, Los mechones de la gloria, Gobstinación
 * groblin, Una grieta en su caparazón, Querido Chanta Klaus y Rojo y negro) y dos logros.
 */
export const releaseFixture = () => structuredClone(release) as unknown as Release

/** Un cliente que sirve esas filas con el formato de los archivos de dofusdude, sin red. */
export function fixtureClient(rows: Release = releaseFixture()): DofusdudeClient {
  return {
    latestVersion: async () => '3.8.4.9',
    file: async (_version, name) => {
      const content =
        name === 'es'
          ? { entries: rows.es }
          : name === 'MAPPED_ALMANAX'
            ? almanax
            : {
                references: {
                  RefIds: rows[name].map(({ class: className, ...data }) => ({
                    type: { class: className },
                    data,
                  })),
                },
              }
      return new TextEncoder().encode(JSON.stringify(content))
    },
    images: async () => new Map(),
  }
}
