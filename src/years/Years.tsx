import { Button, TextInput } from '@mantine/core'
import { proposeHolidays, short as fr } from './calendar'
import { Classes, ClassEditor } from './Classes'
import { ministry, schoolYear as title } from './ministry'
import { HolidayEditor, Holidays, YearCalendar } from './YearCalendar'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { current, dates, outside, read, removable, save, SaveConflict, warnings, type Classroom, type Year } from './model'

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
export function Details({ year: y, titled = true }: { year: Year; titled?: boolean }) {
  return (
    <div>
      {titled && <strong>{y.name}</strong>}
      {titled && ' · '}n° {y.id}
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
  const holidays = draft.holidays ?? []
  // Les dates et les vacances dépendent de l’académie et de l’année.
  function restart(next: Partial<Year>) {
    set({ ...draft, ...next, start: '', end: '', holidays: [] })
    report(holidays.length ? 'Dates et vacances vidées. Propose-les à nouveau.' : '')
  }
  async function suggest() {
    if (!academies.includes(draft.academy)) return report('Choisis une académie.')
    wait(true)
    try {
      const rows = await ministry(draft.academy, number)
      const result = dates(rows, number)
      const found = proposeHolidays(rows, number)
      set({ ...draft, ...result, holidays: holidays.length ? holidays : found })
      report(
        !result.start || !result.end || !found.length
          ? 'Calendrier incomplet. Saisis les dates manquantes. Les vacances se complètent ensuite dans le calendrier.'
          : holidays.length
            ? 'Dates proposées. Vérifie-les avant de valider. Tes vacances déjà réglées sont conservées.'
            : 'Dates et vacances proposées. Vérifie-les avant de valider.',
      )
    } catch {
      report('Calendrier indisponible. Saisis les dates manuellement. Les vacances se saisissent ensuite dans le calendrier.')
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
        <div role="group" aria-label="Vacances de cette année">
          <strong>Vacances</strong>
          <Holidays year={draft} />
          <p>Elles se modifient ensuite dans le calendrier de l’année.</p>
        </div>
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
  const [panel, go] = useState<'year' | 'calendar' | 'holidays'>('year')
  const calendar = useRef<HTMLHeadingElement>(null)
  const others = useRef<HTMLHeadingElement>(null)
  const [classDraft, draftClass] = useState<Classroom>()
  const [pending, lock] = useState(false)
  const [failed, retry] = useState<Change>()
  const [conflict, setConflict] = useState(false)
  const [status, tell] = useState('')
  const [archives, toggle] = useState(false)
  useImperativeHandle(ref, () => ({ unsaved: Boolean(edit || classDraft || failed || panel === 'holidays'), pending, years }), [
    edit, classDraft, failed, panel, pending, years,
  ])
  const selected = years.find((y) => y.id === active)
  const classroom = selected?.classes.find((c) => c.id === selected.activeClass)
  const list = years.filter((y) => y.archived === archives)
  function display(change: Change) {
    replace(change.years)
    select(change.active)
    show(undefined)
    draftClass(undefined)
    retry(undefined)
    setConflict(false)
    toggle(false)
    // Enregistrer des vacances ramène au calendrier. Changer d’année ramène à l’année.
    go((shown) => (change.active !== active ? 'year' : shown === 'holidays' ? 'calendar' : shown))
  }
  // Au retour du calendrier, reprendre au même endroit de l’année.
  const left = useRef(false)
  useEffect(() => {
    if (panel === 'year' && left.current) calendar.current?.focus()
    left.current = panel !== 'year'
  }, [panel])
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
  function updateYear(y: Year) {
    void write({ years: years.map((o) => (o.id === y.id ? y : o)), active: y.id })
  }
  function remove(y: Year) {
    const lost = y.holidays?.length || y.exceptions?.length ? ' et son calendrier' : ''
    if (!confirm('Supprimer définitivement « ' + y.name + ' » n° ' + y.id + lost + ' ?')) return
    void write({ years: years.filter((o) => o.id !== y.id) })
  }
  const open = (next: typeof panel) => {
    tell('')
    go(next)
  }
  const locked = pending || !!failed
  return (
    <section className="years" aria-label="Années scolaires">
      {selected && (
        <p>
          Année active · <strong>{selected.name}</strong>
          <br />
          Classe active · <strong>{classroom?.name ?? 'aucune'}</strong>
        </p>
      )}
      {edit ? (
        <Editor year={edit} busy={locked} onSave={update} onCancel={() => show(undefined)} />
      ) : selected && panel === 'holidays' ? (
        <HolidayEditor year={selected} busy={locked} onSave={updateYear} onCancel={() => open('calendar')} />
      ) : selected && panel === 'calendar' ? (
        <YearCalendar
          year={selected}
          busy={locked}
          onChange={updateYear}
          onHolidays={() => open('holidays')}
          onBack={() => open('year')}
        />
      ) : (
        <>
          {selected && (
            <section className="year" aria-label={'Année ' + selected.name}>
              {classDraft ? (
                <ClassEditor
                  year={selected}
                  draft={classDraft}
                  busy={locked}
                  onSave={updateYear}
                  onCancel={() => draftClass(undefined)}
                />
              ) : (
                <>
                  <h3>Année {selected.name}</h3>
                  <Details year={selected} titled={false} />
                  <fieldset className="classes" disabled={locked}>
                    <Button
                      variant="outline"
                      onClick={() => {
                        tell('')
                        show(selected)
                      }}
                    >
                      Modifier l’année
                    </Button>
                    {removable(selected) ? (
                      <Button color="red" variant="subtle" onClick={() => remove(selected)}>
                        Supprimer cette année vide
                      </Button>
                    ) : (
                      <Button
                        variant="subtle"
                        onClick={() =>
                          write({ years: years.map((y) => (y.id === active ? { ...y, archived: true } : y)) })
                        }
                      >
                        Archiver cette année
                      </Button>
                    )}
                  </fieldset>
                  <h4 ref={calendar} tabIndex={-1}>
                    Calendrier de l’année
                  </h4>
                  <fieldset className="classes" disabled={locked}>
                    <p>
                      {selected.wednesday ? 'Quatre jours et le mercredi matin' : 'Quatre jours par semaine'}, pour
                      toutes les classes.
                    </p>
                    <Holidays year={selected} />
                    <Button variant="outline" onClick={() => open('calendar')}>
                      Régler le calendrier
                    </Button>
                  </fieldset>
                </>
              )}
              <Classes
                key={selected.id}
                year={selected}
                hidden={Boolean(classDraft)}
                busy={locked}
                onEdit={(c) => {
                  tell('')
                  draftClass(c)
                }}
                onChange={updateYear}
              />
            </section>
          )}
          {!classDraft && (
            <section aria-labelledby="other-years">
              <h3 id="other-years" ref={others} tabIndex={-1}>
                {archives
                  ? 'Années archivées'
                  : selected
                    ? 'Autres années'
                    : list.length
                      ? 'Choisis une année'
                      : 'Aucune année active'}
              </h3>
              <fieldset className="classes" disabled={locked}>
                {list
                  .filter((y) => y.id !== active || archives)
                  .map((y) => (
                    <div key={y.id} role="group" aria-label={y.name + ' n° ' + y.id}>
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
                {!archives && (
                  <Button
                    variant={selected ? 'outline' : 'filled'}
                    onClick={() => {
                      tell('')
                      show(blank(years))
                    }}
                  >
                    Créer une année
                  </Button>
                )}
                {(archives || years.some((y) => y.archived)) && (
                  <Button
                    variant="subtle"
                    onClick={() => {
                      toggle(!archives)
                      tell('')
                      others.current?.focus()
                    }}
                  >
                    {archives ? 'Retour aux années' : 'Archives'}
                  </Button>
                )}
              </fieldset>
            </section>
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
