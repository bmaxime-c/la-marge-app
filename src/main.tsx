import { createRoot } from 'react-dom/client'
import { App } from './App'
import { createSupabase } from './auth/supabase'
import { forgetFolder } from './legacy'
import { checkSchema } from './Startup'
import { subjectStore } from './subjects/store'
import { subjectTable } from './subjects/table'
import { yearStore } from './years/store'
import { supabaseTable } from './years/table'

const root = document.getElementById('root')
if (!root) throw new Error('Point de montage introuvable')
forgetFolder()
let client: ReturnType<typeof createSupabase> = null
if (window.location.protocol === 'https:' || window.location.protocol === 'http:') {
  try {
    client = createSupabase()
  } catch {
    // Une configuration invalide conserve une page accessible avec un état indisponible.
  }
}
const connected = client
createRoot(root).render(connected
  ? <App
      auth={connected.auth}
      years={(owner) => yearStore(supabaseTable(connected), owner)}
      subjects={(owner) => subjectStore(subjectTable(connected), owner)}
      check={() => checkSchema((name, args) => connected.rpc(name, args), import.meta.env.LM_MIGRATION)}
    />
  : <App />)
