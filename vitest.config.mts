import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

import { coverageOptions } from './vitest.coverage.mts'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    ...coverageOptions(process.env),
    environment: 'node',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
  },
})
