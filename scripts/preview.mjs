import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const config = resolve('vite.config.ts')
const outDir = resolve('dist-preview')

async function compiler(root, fichier) {
  await build({
    root,
    configFile: existsSync(config) ? config : false,
    publicDir: false,
    plugins: [viteSingleFile({ outputFileName: fichier })],
    build: { outDir, emptyOutDir: root === '.', sourcemap: false },
  })
}

await compiler('.', 'index.html')
if (existsSync('e2e/recette/index.html')) await compiler('e2e/recette', 'recette.html')
