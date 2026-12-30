import { readdirSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

// Dernière migration du dépôt. L’application vérifie au démarrage que la base la possède.
export const migration = readdirSync(new URL('./supabase/migrations/', import.meta.url))
  .filter((name) => name.endsWith('.sql')).sort().at(-1)?.split('_')[0] ?? ''

const production = 'https://xeosgdmtmhgmsbjacfjh.supabase.co'
const preview = 'https://zuwywpxknczstjzmzakg.supabase.co'

function deployment(mode: string) {
  const target = process.env.VERCEL_ENV
  if ((!target && !process.env.VERCEL) || target === 'development') return {}
  if (target === 'preview') {
    // Clé publique du client web. Ne jamais utiliser de clé serveur ici.
    return {
      envPrefix: [],
      define: {
        'import.meta.env.LM_PREVIEW': JSON.stringify('true'),
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(preview),
        'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_53zkkG2slUyEe_tfketB9A_u7Vh_-ur'),
      },
    }
  }
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (target !== 'production' || env.VITE_SUPABASE_URL !== production ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '')) {
    throw Error('Vérifier la cible Vercel et la configuration Supabase de production.')
  }
  return { define: { 'import.meta.env.LM_PREVIEW': JSON.stringify('false') } }
}

export default defineConfig(({ mode }) => {
  const { define, ...target } = deployment(mode)
  return {
    ...target,
    define: { ...define, 'import.meta.env.LM_MIGRATION': JSON.stringify(migration) },
    build: {
      rolldownOptions: {
        onLog(level, log, forward) {
          // Application entièrement cliente. Conserver tous les autres avertissements.
          if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.message.includes('use client') &&
            log.message.includes('node_modules/@mantine/')) return
          forward(level, log)
        },
      },
    },
  }
})
