import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      // Un catch vacío lleva un comentario que diga por qué se ignora, o avisa a Sentry.
      'no-empty': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^(_|ignore)',
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    '.next-analytics/**',
    'next-env.d.ts',
    'src/payload-types.ts',
    'src/payload-generated-schema.ts',
    'src/app/(payload)/admin/importMap.js',
    'src/migrations/**',
    'tmp/**',
    'playwright-report/**',
    'test-results/**',
    '.lighthouseci/**',
    // Copias tal cual de silvestre-checklist: las pruebas las leen así
    'tests/fixtures/silvestre-checklist/**',
    // El lector de texto de tesseract.js, copiado tal cual de su paquete
    'public/lector/**',
  ]),
])
