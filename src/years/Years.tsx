import { Button, TextInput } from '@mantine/core'
import { holidayError, proposeHolidays, short as fr } from './calendar'
import { ClassCalendar, Holidays } from './ClassCalendar'
import { Classes, ClassEditor } from './Classes'
import { ClassHours, type HoursForm } from './ClassHours'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { current, dates, outside, putClass, read, removable, save, SaveConflict, warnings, type Classroom, type Holiday, type Year } from './model'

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
  const [wrong, point] = useState<{ index: number; text: string }>()
  const holidays = draft.holidays ?? []
  const form = useRef<HTMLFormElement>(null)
  // Position des vacances à atteindre après un ajout, un retrait ou une erreur. -1 vise le bouton d’ajout.
  const target = useRef<number>(undefined)
  useEffect(() => {
    if (target.current === undefined) return
    const row = form.current?.querySelector<HTMLElement>('[data-holiday="' + target.current + '"]')
    target.current = undefined
    row?.focus()
  }, [draft.holidays, wrong])
  function setHolidays(list: Holiday[], focus?: number) {
    target.current = focus
    point(undefined)
    set({ ...draft, holidays: list })
  }
  const change = (index: number, value: Partial<Holiday>) =>
    setHolidays(holidays.map((h, i) => (i === index ? { ...h, ...value } : h)))
  // Les dates et les vacances dépendent de l’académie et de l’année.
  function restart(next: Partial<Year>) {
    point(undefined)
    set({ ...draft, ...next, start: '', end: '', holidays: [] })
    report(holidays.length ? 'Dates et vacances vidées. Propose-les à nouveau ou saisis-les.' : '')
  }
  async function suggest() {
    if (!academies.includes(draft.academy)) return report('Choisis une académie.')
    if (holidays.length && !confirm('Remplacer les dates et les vacances déjà saisies par celles du ministère ?')) return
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
      const rows = (await response.json()).results
      const result = dates(rows, number)
      const found = proposeHolidays(rows, number)
      point(undefined)
      set({ ...draft, ...result, holidays: found.length ? found : holidays })
      report(
        result.start && result.end && found.length
          ? 'Dates et vacances proposées. Vérifie-les avant de valider.'
          : 'Calendrier incomplet. Saisis les dates ou les vacances manquantes.',
      )
    } catch {
      report('Calendrier indisponible. Saisis les dates et les vacances manuellement.')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim() || draft.start > draft.end)
          return report('Vérifie l’intitulé et l’ordre des dates.')
        const errors = holidays.map((h) => holidayError(draft, h))
        const index = errors.findIndex(Boolean)
        if (index >= 0) {
          target.current = index
          return point({ index, text: errors[index]! })
        }
        onSave?.({
          ...draft,
          name: draft.name.trim(),
          holidays: holidays
            .map((h) => ({ ...h, name: h.name.trim() }))
            .sort((a, b) => a.start.localeCompare(b.start)),
        })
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
              restart({ academy: e.target.value })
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
              restart({ name: draft.name === title(number) ? title(n) : draft.name })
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
          Proposer les dates et vacances du ministère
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
        <fieldset className="classes">
          <legend>Vacances scolaires</legend>
          <p>Les jours fériés nationaux sont déjà exclus. Une fermeture locale se règle dans le calendrier de la classe.</p>
          {holidays.map((h, i) => (
            <div key={i} role="group" aria-label={h.name || 'Vacances ' + (i + 1)}>
              <TextInput
                classNames={{ input: 'mantine-focus-always' }}
                required
                label="Nom des vacances"
                data-holiday={i}
                value={h.name}
                error={wrong?.index === i && wrong.text}
                errorProps={{ role: 'alert' }}
                onChange={(e) => change(i, { name: e.target.value })}
              />
              <TextInput
                classNames={{ input: 'mantine-focus-always' }}
                required
                type="date"
                label="Premier jour sans classe"
                value={h.start}
                onChange={(e) => change(i, { start: e.target.value })}
              />
              <TextInput
                classNames={{ input: 'mantine-focus-always' }}
                required
                type="date"
                label="Dernier jour sans classe"
                description="La veille de la reprise."
                value={h.end}
                onChange={(e) => change(i, { end: e.target.value })}
              />
              <Button
                type="button"
                variant="subtle"
                onClick={() => setHolidays(holidays.filter((_, n) => n !== i), -1)}
              >
                Retirer {h.name || 'ces vacances'}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            data-holiday={-1}
            onClick={() => setHolidays([...holidays, { name: '', start: '', end: '' }], holidays.length)}
          >
            Ajouter des vacances
          </Button>
        </fieldset>
        <Button type="submit">{year.start ? 'Enregistrer les modifications' : 'Créer l’année'}</Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
      </fieldset>
    </form>
  )
}

type Change = { years: Year[]; active?: number }
export type Picker = Window & {
  showDirectoryPicker?: (options: { mode: string }) => Promise<FileSystemDirectoryHandle>
}
export type YearStatus = { unsaved: boolean; pending: boolean; years: Year[] }

export function Years({ owner, folder, initial, onMove, onFailure, ref }: {
  owner: string
  folder: FileSystemDirectoryHandle
  initial: Year[]
  onMove: (folder: FileSystemDirectoryHandle) => Promise<string>
  onFailure: () => void
  ref?: Ref<YearStatus>
}) {
  const [years, replace] = useState(initial)
  const [active, select] = useState(() => current(initial, new Date().toLocaleDateString('sv-SE')))
  const [edit, show] = useState<Year>()
  const [classDraft, draftClass] = useState<Classroom>()
  const [hoursForm, openHours] = useState<HoursForm>()
  const [pending, lock] = useState(false)
  const [failed, retry] = useState<Change>()
  const [conflict, setConflict] = useState(false)
  const [status, tell] = useState('')
  const [archives, toggle] = useState(false)
  useImperativeHandle(ref, () => ({ unsaved: Boolean(edit || classDraft || hoursForm || failed), pending, years }), [
    edit, classDraft, hoursForm, failed, pending, years,
  ])
  const selected = years.find((y) => y.id === active)
  const classroom = selected?.classes.find((c) => c.id === selected.activeClass)
  const list = years.filter((y) => y.archived === archives)
  function display(change: Change) {
    replace(change.years)
    select(change.active)
    show(undefined)
    draftClass(undefined)
    openHours(undefined)
    retry(undefined)
    setConflict(false)
    toggle(false)
  }
  async function recover(copy: boolean) {
    if (!failed || pending) return
    if (!copy && !confirm('Abandonner les modifications non enregistrées et recharger le dossier ?')) return
    lock(true)
    try {
      if (copy) {
        const target = await (window as Picker).showDirectoryPicker!({ mode: 'readwrite' })
        if (await target.isSameEntry(folder)) throw Error('Même dossier')
        tell('Enregistrement de la copie en cours…')
        await save(target, owner, failed.years, null)
        display(failed)
        tell('Copie enregistrée. Tu travailles dans le nouveau dossier. ' + (await onMove(target)))
      } else {
        const loaded = await read(folder, owner)
        display({ years: loaded, active: current(loaded, new Date().toLocaleDateString('sv-SE')) })
        tell('Version du disque rechargée.')
      }
    } catch {
      tell(copy
        ? 'Copie non enregistrée. Choisis un autre dossier vide. Ta saisie reste dans cet onglet.'
        : 'Rechargement impossible. Ta saisie reste dans cet onglet.')
      onFailure()
    } finally {
      lock(false)
    }
  }
  async function write(change: Change) {
    if (pending) return
    lock(true)
    tell('Enregistrement en cours…')
    try {
      await save(folder, owner, change.years, years)
      display(change)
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
      onFailure()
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
    const lost = y.holidays?.length ? ' et ses vacances' : ''
    if (!confirm('Supprimer définitivement « ' + y.name + ' » n° ' + y.id + lost + ' ?')) return
    void write({ years: years.filter((o) => o.id !== y.id) })
  }
  return (
    <section className="years" aria-label="Années scolaires">
      <h3>Années scolaires</h3>
      {selected && (
        <p>
          Année active · <strong>{selected.name}</strong>
          <br />
          Classe active ·{' '}
          <strong>{classroom?.name ?? 'aucune'}</strong>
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
      ) : hoursForm ? null : (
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
              <Holidays year={selected} />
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
          hidden={Boolean(classDraft || hoursForm)}
          busy={pending || !!failed}
          onEdit={(c) => {
            tell('')
            draftClass(c)
          }}
          onChange={updateClasses}
        />
      )}
      {selected && classroom && !edit && !classDraft && !hoursForm && !archives && (
        <ClassCalendar
          key={selected.id + '-' + classroom.id}
          year={selected}
          classroom={classroom}
          busy={pending || !!failed}
          onChange={(c) => updateClasses(putClass(selected, c))}
        />
      )}
      {selected && classroom && !edit && !classDraft && !archives && (
        <ClassHours
          key={'hours-' + selected.id + '-' + classroom.id}
          classroom={classroom}
          open={hoursForm}
          busy={pending || !!failed}
          onOpen={(form) => {
            tell('')
            openHours(form)
          }}
          onChange={(c) => updateClasses(putClass(selected, c))}
        />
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
