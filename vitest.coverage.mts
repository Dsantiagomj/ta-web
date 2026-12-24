// La cobertura de las pruebas unitarias y de integración. COVERAGE lleva el nombre de la
// parte (unit, integration, integration-1…): cada una deja su archivo en .vitest-reports/ y
// `pnpm coverage:report` los junta en un solo informe (coverage/).
// Solo informa: sin topes.
import type { InlineConfig } from 'vitest/node'

export function coverageOptions(env: Record<string, string | undefined>) {
  const part = env.COVERAGE
  return {
    coverage: {
      enabled: Boolean(part),
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // Lo generado y las migraciones no se prueban línea a línea.
      exclude: [
        'src/migrations/**',
        'src/payload-types.ts',
        'src/payload-generated-schema.ts',
        'src/app/(payload)/**',
        '**/*.d.ts',
      ],
      reporter: ['json-summary'],
    },
    // Con reporters propios, Vitest deja de poner solo el de GitHub: se pide aquí.
    ...(part && {
      reporters: [
        'default',
        ...(env.GITHUB_ACTIONS === 'true' ? ['github-actions'] : []),
        ['blob', { outputFile: `.vitest-reports/${part}.json` }] as [
          'blob',
          { outputFile: string },
        ],
      ],
    }),
  } satisfies Pick<InlineConfig, 'coverage' | 'reporters'>
}
