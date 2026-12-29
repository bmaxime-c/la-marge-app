import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [...configDefaults.include, 'scripts/*.integration.mjs'],
    allowOnly: false,
    passWithNoTests: false,
  },
})
