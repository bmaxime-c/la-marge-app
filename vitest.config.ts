import { configDefaults, defineConfig } from 'vitest/config'
import { migration } from './vite.config.ts'

export default defineConfig({
  define: { 'import.meta.env.LM_MIGRATION': JSON.stringify(migration) },
  test: {
    include: [...configDefaults.include, 'scripts/*.integration.mjs'],
    allowOnly: false,
    passWithNoTests: false,
  },
})
