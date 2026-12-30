// Installe les migrations d’une PR dans la base de test partagée, ou la remet à zéro.
// Exécution depuis la racine du dépôt. PREVIEW_DB_URL désigne la base, en mode « session ».
// Le mot de passe reste dans PGPASSWORD, lu par psql et la CLI : jamais dans une adresse ni une commande.
import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, readdirSync } from 'node:fs'

const testRef = 'zuwywpxknczstjzmzakg'
const repo = 'repos/bmaxime-c/la-marge-app/'
const folder = 'supabase/migrations'
const resetName = 'Remise à zéro de la base de test'
const supabase = 'supabase@2.122.1'

export const versions = (files) => files
  .map((file) => /(?:^|\/)(\d{14})_[^/]*\.sql$/.exec(file)?.[1]).filter(Boolean).sort()

// Décide à partir des faits : migrations de la PR fusionnée avec main, de main et de la base.
export function decide({ head, main, applied }) {
  if (head.every((version) => main.includes(version))) return { action: 'none' }
  const foreign = applied.filter((version) => !head.includes(version) && !main.includes(version))
  if (foreign.length) return { action: 'block', foreign }
  return { action: head.every((version) => applied.includes(version)) ? 'none' : 'install' }
}

export function explain(foreign, pulls) {
  const holders = pulls.filter((pull) => versions(pull.files).some((version) => foreign.includes(version)))
  const migrations = 'Migration étrangère dans la base de test : ' + foreign.join(', ') + '.'
  return holders.length
    ? migrations + ' Elle est portée par ' + holders.map((pull) => 'la PR #' + pull.number).join(', ') +
      '. Attendre sa fusion, puis mettre cette PR à jour avec main.'
    : migrations + ' Aucune PR ouverte ne la porte : reste d’une PR abandonnée ou d’un script modifié. ' +
      'Lancer « ' + resetName + ' » dans GitHub Actions, puis relancer ce contrôle.'
}

// Seule la base de test, ou une base locale, peut être visée. Le mode « session » garde le verrou.
export function allowed(url) {
  let target
  try {
    target = new URL(url)
  } catch {
    return false
  }
  // Un paramètre d’adresse pourrait désigner un autre serveur.
  if ([...target.searchParams.keys()].some((name) => name !== 'sslmode')) return false
  const { hostname, port, username } = target
  if (hostname === '127.0.0.1') return true
  if (port !== '5432') return false
  return hostname === 'db.' + testRef + '.supabase.co' ||
    (hostname.endsWith('.pooler.supabase.com') && username === 'postgres.' + testRef)
}

// L’adresse copiée depuis Supabase, sans ce qui tient la place du mot de passe.
export function connection(url) {
  if (!allowed(url)) {
    throw new Error('La variable SUPABASE_PREVIEW_DB_URL doit contenir l’adresse « Session pooler » ' +
      '(port 5432) de la base de test.')
  }
  const target = new URL(url)
  target.password = ''
  return target.href
}

const psql = (url, sql) => execFileSync('psql', [url, '-X', '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql],
  { encoding: 'utf8' }).split('\n').filter(Boolean)

function applied(url) {
  if (psql(url, "select to_regclass('supabase_migrations.schema_migrations') is not null")[0] !== 't') return []
  return psql(url, 'select version from supabase_migrations.schema_migrations order by version')
}

// Une seule installation à la fois : le verrou tient tant que cette session reste ouverte.
async function locked(url, action) {
  const session = spawn('psql', [url, '-X', '-At', '-v', 'ON_ERROR_STOP=1'], { stdio: ['pipe', 'pipe', 'inherit'] })
  try {
    await new Promise((resolve, reject) => {
      session.on('exit', () => reject(new Error('Base de test injoignable')))
      session.stdout.on('data', (data) => String(data).includes('verrou') && resolve())
      session.stdin.write('select pg_advisory_lock(131);\n\\echo verrou\n')
    })
    return action()
  } finally {
    session.stdin.end()
  }
}

const push = (url) => execFileSync('npx', ['--yes', supabase, 'db', 'push', '--db-url', url, '--include-all', '--yes'],
  { stdio: 'inherit' })

function api(path, filter) {
  return execFileSync('gh', ['api', '--paginate', repo + path, '--jq', filter], { encoding: 'utf8' })
    .split('\n').filter(Boolean).map((line) => JSON.parse(line))
}
const openPulls = () => api('pulls?state=open&per_page=100', '.[] | {number, sha: .head.sha}').map((pull) => ({
  ...pull,
  files: api('pulls/' + pull.number + '/files?per_page=100',
    '.[] | select(.status != "removed") | .filename | @json'),
}))

const migrationsOnDisk = () => versions(readdirSync(folder))
const migrationsOfMain = () => versions(
  execFileSync('git', ['ls-tree', '--name-only', 'origin/main', folder + '/'], { encoding: 'utf8' }).split('\n'))

function report(message) {
  console.log(message)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + '\n\n')
}

function target() {
  for (const [name, value] of [['Variable SUPABASE_PREVIEW_DB_URL', process.env.PREVIEW_DB_URL],
    ['Secret SUPABASE_PREVIEW_DB_PASSWORD', process.env.PGPASSWORD]]) {
    if (!value) throw new Error(name + ' absent. Voir docs/technique/supabase-auth.md.')
  }
  return connection(process.env.PREVIEW_DB_URL)
}

async function install() {
  const head = migrationsOnDisk()
  const main = migrationsOfMain()
  // Sans nouvelle migration, ne pas même joindre la base : rien ne peut bloquer cette PR.
  if (head.every((version) => main.includes(version))) return report('Aucune nouvelle migration. Base de test inchangée.')
  const url = target()
  await locked(url, () => {
    const decision = decide({ head, main, applied: applied(url) })
    if (decision.action === 'block') {
      report('Bloqué, rien n’a été modifié. ' + explain(decision.foreign, openPulls()))
      process.exitCode = 1
    } else if (decision.action === 'install') {
      push(url)
      report('Migrations installées dans la base de test.')
    } else report('Migrations déjà installées. Base de test inchangée.')
  })
}

// Retire les objets créés par les migrations. Les comptes, dans le schéma `auth`, sont conservés.
const wipe = `
do $$
declare command text;
begin
  for command in
    select format('drop %s if exists public.%I cascade',
      case c.relkind when 'v' then 'view' when 'm' then 'materialized view' when 'S' then 'sequence' else 'table' end,
      c.relname)
    from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'S')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
    order by c.relkind = 'S'
  loop execute command; end loop;
  for command in
    select format('drop routine if exists %s cascade', p.oid::regprocedure) from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop execute command; end loop;
  for command in
    select format('drop type if exists %s cascade', t.oid::regtype) from pg_type t
    where t.typnamespace = 'public'::regnamespace and t.typtype in ('e', 'd')
      and not exists (select 1 from pg_depend d where d.objid = t.oid and d.deptype = 'e')
  loop execute command; end loop;
end $$;
drop schema if exists supabase_migrations cascade;
`

// Aucun ancien résultat vert ne doit subsister : relancer le contrôle des PR avec migration.
async function rerun(priority) {
  const main = migrationsOfMain()
  const pulls = openPulls()
    .filter((pull) => versions(pull.files).some((version) => !main.includes(version)))
    .sort((a, b) => Number(b.number === priority) - Number(a.number === priority))
  for (const { number, sha } of pulls) {
    const [run] = api('actions/workflows/base-preview.yml/runs?head_sha=' + sha, '.workflow_runs[] | {id}')
    if (!run) {
      report('PR #' + number + ' — aucun contrôle à relancer.')
      continue
    }
    execFileSync('gh', ['api', '-X', 'POST', repo + 'actions/runs/' + run.id + '/rerun', '--silent'])
    report('PR #' + number + ' — contrôle base-preview relancé.')
    // La PR prioritaire doit finir avant les autres pour occuper la base.
    if (number !== priority) continue
    for (let attempt = 0; attempt < 60; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 10000))
      if (api('actions/runs/' + run.id, '{status}')[0].status === 'completed') break
    }
  }
}

async function reset(priority) {
  const url = target()
  await locked(url, () => {
    psql(url, wipe)
    if (migrationsOnDisk().length) push(url)
    report('Base de test remise à zéro, migrations de main réinstallées, comptes de test conservés.')
  })
  if (process.env.GH_TOKEN) await rerun(priority)
}

if (import.meta.main) {
  if (process.argv[2] === '--remise-a-zero') await reset(Number(process.argv[3]) || undefined)
  else await install()
}
