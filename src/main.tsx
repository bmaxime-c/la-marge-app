import { createRoot } from 'react-dom/client'
import { App } from './App'
import { createAuth } from './auth/supabase'

const root = document.getElementById('root')
if (!root) throw new Error('Point de montage introuvable')
let auth: ReturnType<typeof createAuth> = null
if (window.location.protocol === 'https:' || window.location.protocol === 'http:') {
  try {
    auth = createAuth()
  } catch {
    // Une configuration invalide conserve une page accessible avec un état indisponible.
  }
}
createRoot(root).render(<App auth={auth} />)
