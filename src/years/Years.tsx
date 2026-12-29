import { Button, TextInput } from '@mantine/core'
import { Classes, ClassEditor } from './Classes'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { forget, recall, remember, reopen } from './folder'
import { current, dates, filename, outside, read, removable, save, SaveConflict, warnings, type Classroom, type Year } from './model'

const academies = [
  'Aix-Marseille',
  'Amiens',
  'Besançon',
  'Bordeaux',
  'Clermont-Ferrand',
  'Corse',
  'Créteil',
  'Dijon',
  'Grenoble',
  'Lille',
  'Limoges',
  'Lyon',
  'Montpellier',
  'Nancy-Metz',
  'Nantes',
  'Nice',
  'Normandie',
  'Orléans-Tours',
  'Paris',
  'Poitiers',
  'Reims',
  'Rennes',
  'Strasbourg',
  'Toulouse',
  'Versailles',
]
const fr = (day: string) => day.split('-').reverse().join('/')
const title = (year: number) => year + '-' + (year + 1)
function blank(years: Year[]): Year {
  const year = new Date().getFullYear()
  return {
    id: years.reduce((n, y) => Math.max(n, y.id + 1), 1),
    name: title(year),
    academy: '',
    start: '',
    end: '',
    periods: [],
    classes: [],
    archived: false,
  }
}
export function Details({ year: y }: { year: Year }) {
  return (
    <div>
      <strong>
        {y.name} · n° {y.id}
      </strong>
      <br />
      {y.academy} · du {fr(y.start)} au {fr(y.end)}
      {outside(y).map((p, i) => (
        <p key={i}>
          Période à corriger du {fr(p.start)} au {fr(p.end)}
        </p>
      ))}
    </div>
  )
}

export function Editor({
  year,
  onSave,
  onCancel,
  busy,
}: {
  year: Year
  onSave?: (y: Year) => void
  onCancel?: () => void
  busy?: boolean
}) {
  const [draft, set] = useState(year)
  const [number, choose] = useState(Number(year.start.slice(0, 4)) || new Date().getFullYear())
  const [loading, wait] = useState(false)
  const [message, report] = useState('')
  async function suggest() {
    if (!academies.includes(draft.academy)) return report('Choisis une académie.')
    wait(true)
    try {
      const query = new URLSearchParams({
        where:
          "location='" +
          draft.academy +
          "' AND annee_scolaire in ('" +
          title(number - 1) +
          "','" +
          title(number) +
          "')",
        timezone: 'Europe/Paris',
        limit: '100',
      })
      const response = await fetch(
        'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?' +
          query,
        { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) },
      )
      if (!response.ok) throw Error()
      const result = dates((await response.json()).results, number)
      set({ ...draft, ...result })
      report(
        result.start && result.end
          ? 'Dates proposées. Vérifie-les avant de valider.'
          : 'Calendrier incomplet. Saisis les dates manquantes.',
      )
    } catch {
      report('Calendrier indisponible. Saisis les dates manuellement.')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim() || draft.start > draft.end)
          return report('Vérifie l’intitulé et l’ordre des dates.')
        onSave?.({ ...draft, name: draft.name.trim() })
      }}
    >
      <fieldset className="auth-form" disabled={busy || loading}>
        <legend>Année scolaire</legend>
        <label>
          Académie
          <select
            required
            value={draft.academy}
            onChange={(e) => {
              set({ ...draft, academy: e.target.value, start: '', end: '' })
              report('')
            }}
          >
            <option value="">Choisir une académie</option>
            {academies.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Année de rentrée
          <select
            value={number}
            onChange={(e) => {
              const n = Number(e.target.value)
              choose(n)
              set({
                ...draft,
                name: draft.name === title(number) ? title(n) : draft.name,
                start: '',
                end: '',
              })
              report('')
            }}
          >
            {Array.from({ length: 31 }, (_, i) => new Date().getFullYear() - 15 + i).map((n) => (
              <option key={n} value={n}>
                {title(n)}
              </option>
            ))}
          </select>
        </label>
        <Button type="button" variant="outline" onClick={suggest}>
          Proposer les dates du ministère
        </Button>
        <div role="status">{loading ? 'Recherche du calendrier…' : message}</div>
        <TextInput
          classNames={{ input: 'mantine-focus-always' }}
          required
          label="Intitulé"
          value={draft.name}
          onChange={(e) => set({ ...draft, name: e.target.value })}
        />
        <TextInput
          classNames={{ input: 'mantine-focus-always' }}
          required
          type="date"
          label="Rentrée des élèves"
          value={draft.start}
          onChange={(e) => set({ ...draft, start: e.target.value })}
        />
        <TextInput
          classNames={{ input: 'mantine-focus-always' }}
          required
          type="date"
          label="Dernier jour inclus"
          value={draft.end}
          onChange={(e) => set({ ...draft, end: e.target.value })}
        />
        <Button type="submit">{year.start ? 'Enregistrer les modifications' : 'Créer l’année'}</Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
      </fieldset>
    </form>
  )
}

type Change = { years: Year[]; active?: number }
type Picker = Window & {
  showDirectoryPicker?: (options: { mode: string }) => Promise<FileSystemDirectoryHandle>
}
export type YearStatus = { unsaved: boolean; pending: boolean }

export function Years({ owner, ref }: { owner?: string; ref?: Ref<YearStatus> }) {
  const [folder, open] = useState<FileSystemDirectoryHandle>()
  const [known, know] = useState<FileSystemDirectoryHandle>()
  const [keep, setKeep] = useState(false)
  const [years, replace] = useState<Year[]>([])
  const [active, select] = useState<number>()
  const [edit, show] = useState<Year>()
  const [classDraft, draftClass] = useState<Classroom>()
  const [pending, lock] = useState(false)
  const [failed, retry] = useState<Change>()
  const [conflict, setConflict] = useState(false)
  const [status, tell] = useState('')
  const [archives, toggle] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const refocus = useRef(false)
  // Le bouton activé disparaît après une action sur le dossier. Ramener le focus au titre.
  useEffect(() => {
    if (pending || !refocus.current) return
    refocus.current = false
    heading.current?.focus()
  }, [pending])
  useImperativeHandle(ref, () => ({ unsaved: Boolean(edit || classDraft || failed), pending }), [edit, classDraft, failed, pending])
  useEffect(() => {
    if (!owner || !(window as Picker).showDirectoryPicker) return
    let mounted = true
    recall(owner).then(
      (handle) => {
        if (!mounted || !handle) return
        know(handle)
        setKeep(true)
      },
      () => {
        // Sans stockage du navigateur, l’enseignant choisit son dossier comme avant.
      },
    )
    return () => {
      mounted = false
    }
  }, [owner])
  const selected = years.find((y) => y.id === active)
  const list = years.filter((y) => y.archived === archives)
  if (typeof window === 'undefined' || !(window as Picker).showDirectoryPicker)
    return (
      <p>Pour enregistrer les années dans un dossier local, utilise Chrome ou Edge sur ordinateur.</p>
    )
  function start(handle: FileSystemDirectoryHandle, loaded: Year[]) {
    open(handle)
    replace(loaded)
    select(current(loaded, new Date().toLocaleDateString('sv-SE')))
  }
  // Aligne la mémoire du navigateur sur le choix de l’enseignant. Renvoie un message en cas d’échec.
  async function memorize(handle: FileSystemDirectoryHandle | undefined) {
    if (!owner) return ''
    try {
      if (handle) await remember(owner, handle)
      else await forget(owner)
      know(handle)
      return ''
    } catch {
      return handle
        ? 'Dossier ouvert, mais non mémorisé par ce navigateur. Tu devras le choisir à nouveau la prochaine fois.'
        : 'Ce navigateur n’a pas pu oublier le dossier. Réessaie.'
    }
  }
  async function resume() {
    if (!owner || !known || pending) return
    refocus.current = true
    lock(true)
    tell('')
    const result = await reopen(known, owner)
    if (result.years) start(known, result.years)
    else tell(result.problem)
    lock(false)
  }
  async function forgetFolder() {
    refocus.current = true
    lock(true)
    const problem = await memorize(undefined)
    if (!problem) setKeep(false)
    tell(problem || 'Dossier oublié sur cet ordinateur. Tes fichiers restent intacts.')
    lock(false)
  }
  async function pick() {
    if (!owner) return
    refocus.current = true
    lock(true)
    try {
      const handle = await (window as Picker).showDirectoryPicker!({ mode: 'readwrite' })
      const loaded = await read(handle, owner)
      start(handle, loaded)
      tell(keep || known ? await memorize(keep ? handle : undefined) : '')
    } catch {
      tell(
        'Dossier non ouvert. Vérifie les droits, le compte et le fichier ou choisis un autre dossier.',
      )
    } finally {
      lock(false)
    }
  }
  function display(handle: FileSystemDirectoryHandle, change: Change) {
    open(handle)
    replace(change.years)
    select(change.active)
    show(undefined)
    draftClass(undefined)
    retry(undefined)
    setConflict(false)
    toggle(false)
  }
  async function recover(copy: boolean) {
    if (!folder || !owner || !failed || pending) return
    if (!copy && !confirm('Abandonner les modifications non enregistrées et recharger le dossier ?')) return
    lock(true)
    try {
      if (copy) {
        const target = await (window as Picker).showDirectoryPicker!({ mode: 'readwrite' })
        if (await target.isSameEntry(folder)) throw Error('Même dossier')
        tell('Enregistrement de la copie en cours…')
        await save(target, owner, failed.years, null)
        display(target, failed)
        const problem = known ? await memorize(target) : ''
        tell('Copie enregistrée. Tu travailles dans le nouveau dossier. ' + problem)
      } else {
        const loaded = await read(folder, owner)
        display(folder, { years: loaded, active: current(loaded, new Date().toLocaleDateString('sv-SE')) })
        tell('Version du disque rechargée.')
      }
    } catch {
      tell(copy
        ? 'Copie non enregistrée. Choisis un autre dossier vide. Ta saisie reste dans cet onglet.'
        : 'Rechargement impossible. Ta saisie reste dans cet onglet.')
    } finally {
      lock(false)
    }
  }
  async function write(change: Change) {
    if (!owner || !folder || pending) return
    lock(true)
    tell('Enregistrement en cours…')
    try {
      await save(folder, owner, change.years, years)
      display(folder, change)
      tell('Enregistré')
    } catch (error) {
      retry(change)
      if (error instanceof SaveConflict) {
        setConflict(true)
        tell('Le fichier a changé depuis son ouverture. Tes modifications restent dans cet onglet.')
        return
      }
      tell(
        'Échec de l’enregistrement. Modifications conservées dans cet onglet. Vérifie le dossier puis réessaie.',
      )
    } finally {
      lock(false)
    }
  }
  function update(y: Year) {
    const alerts = warnings(years, y)
    if (alerts.length && !confirm(alerts.join(' ') + ' Continuer ?')) return
    void write({ years: [...years.filter((o) => o.id !== y.id), y], active: y.id })
  }
  function updateClasses(y: Year) {
    void write({ years: years.map((o) => (o.id === y.id ? y : o)), active: y.id })
  }
  function remove(y: Year) {
    if (!confirm('Supprimer définitivement « ' + y.name + ' » n° ' + y.id + ' ?')) return
    void write({ years: years.filter((o) => o.id !== y.id) })
  }
  return (
    <section className="years" aria-label="Années scolaires">
      <h3 ref={heading} tabIndex={-1}>
        Années scolaires
      </h3>
      {!folder ? (
        <>
          <p>
            Sur ton ordinateur personnel, choisis un dossier privé. Les années y seront enregistrées dans{' '}
            {filename} en clair.
          </p>
          <fieldset className="classes" disabled={pending}>
            <legend>{known ? 'Dossier mémorisé · ' + known.name : 'Dossier du cahier'}</legend>
            {known && <Button onClick={resume}>Rouvrir {known.name}</Button>}
            <label className="keep">
              <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
              Se souvenir de ce dossier sur cet ordinateur
            </label>
            <p>Laisse la case décochée sur un ordinateur partagé.</p>
            <Button variant={known ? 'outline' : 'filled'} onClick={pick}>
              {known ? 'Choisir un autre dossier' : 'Choisir mon dossier'}
            </Button>
            {known && (
              <Button variant="subtle" onClick={forgetFolder}>
                Oublier ce dossier
              </Button>
            )}
          </fieldset>
        </>
      ) : (
        <>
          <p>
            Dossier · {folder.name}
            {known && ' · mémorisé sur cet ordinateur'}
          </p>
          {known && !edit && !classDraft && (
            <fieldset className="classes" disabled={pending || !!failed}>
              <Button variant="subtle" onClick={forgetFolder}>
                Oublier ce dossier
              </Button>
            </fieldset>
          )}
          {selected && (
            <p>
              Année active · <strong>{selected.name}</strong>
              <br />
              Classe active ·{' '}
              <strong>{selected.classes.find((c) => c.id === selected.activeClass)?.name ?? 'aucune'}</strong>
            </p>
          )}
          {selected && classDraft ? (
            <ClassEditor
              year={selected}
              draft={classDraft}
              busy={pending || !!failed}
              onSave={updateClasses}
              onCancel={() => draftClass(undefined)}
            />
          ) : edit ? (
            <Editor
              year={edit}
              busy={pending || !!failed}
              onSave={update}
              onCancel={() => show(undefined)}
            />
          ) : (
            <fieldset disabled={pending || !!failed} className="auth-form">
              <legend>
                {archives
                  ? 'Archives'
                  : selected
                    ? 'Année active'
                    : list.length
                      ? 'Choisis une année'
                      : 'Aucune année active'}
              </legend>
              {!archives && selected && (
                <>
                  <Details year={selected} />
                  <Button
                    variant="outline"
                    onClick={() => {
                      tell('')
                      show(selected)
                    }}
                  >
                    Modifier l’année
                  </Button>
                </>
              )}
              {!archives && (
                <Button
                  onClick={() => {
                    tell('')
                    show(blank(years))
                  }}
                >
                  Créer une année
                </Button>
              )}
              {list
                .filter((y) => y.id !== active || archives)
                .map((y) => (
                  <div key={y.id}>
                    <Details year={y} />
                    {archives ? (
                      <Button variant="outline" onClick={() => update({ ...y, archived: false })}>
                        Restaurer le n° {y.id}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => {
                          select(y.id)
                          tell('')
                        }}
                      >
                        Activer le n° {y.id}
                      </Button>
                    )}
                  </div>
                ))}
              {(archives || years.some((y) => y.archived)) && (
                <Button
                  variant="subtle"
                  onClick={() => {
                    toggle(!archives)
                    tell('')
                  }}
                >
                  {archives ? 'Retour aux années' : 'Archives'}
                </Button>
              )}
              {!archives &&
                selected &&
                (removable(selected) ? (
                  <Button color="red" variant="subtle" onClick={() => remove(selected)}>
                    Supprimer cette année vide
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    onClick={() =>
                      write({
                        years: years.map((y) => (y.id === active ? { ...y, archived: true } : y)),
                      })
                    }
                  >
                    Archiver cette année
                  </Button>
                ))}
            </fieldset>
          )}
          {selected && !edit && !archives && (
            <Classes
              key={selected.id}
              year={selected}
              hidden={Boolean(classDraft)}
              busy={pending || !!failed}
              onEdit={(c) => {
                tell('')
                draftClass(c)
              }}
              onChange={updateClasses}
            />
          )}
        </>
      )}
      <p role="status">{status}</p>
      {conflict ? (
        <ConflictActions busy={pending} copy={() => recover(true)} reload={() => recover(false)} />
      ) : failed && (
        <Button disabled={pending} onClick={() => write(failed)}>
          Réessayer l’enregistrement
        </Button>
      )}
    </section>
  )
}

export function ConflictActions({ busy, copy, reload }: {
  busy: boolean
  copy: () => void
  reload: () => void
}) {
  return (
    <div className="auth-form">
      <p>Pour garder ta version, choisis un autre dossier privé vide. Le fichier original restera intact.</p>
      <Button disabled={busy} onClick={copy}>Conserver une copie</Button>
      <Button disabled={busy} variant="subtle" onClick={reload}>
        Abandonner mes modifications et recharger
      </Button>
    </div>
  )
}
