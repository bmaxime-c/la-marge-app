import { Button } from '@mantine/core'
import { Card, Tile } from '../ui/Card'
import { Icon, type IconName } from '../ui/Icon'
import { Note } from '../ui/Note'
import { longDate, short as fr } from './calendar'
import { ClassAdvice, Classes, ClassEditor } from './Classes'
import { ClassHours, type HoursForm } from './ClassHours'
import { DaysOff } from './YearCalendar'
import { blank, Steps, YearSetup } from './YearSetup'
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import { current, outside, read, removable, putClass, removableClass, save, SaveConflict, warnings, type Classroom, type Year } from './model'

const toFix = (year: Year) => outside(year).map((p) => 'Période à corriger du ' + fr(p.start) + ' au ' + fr(p.end))

export function Details({ year: y, children }: { year: Year; children?: ReactNode }) {
  return (
    <Card
      icon="day"
      role="group"
      aria-label={y.name + ' n° ' + y.id}
      title={y.name + ' · n° ' + y.id}
      details={[y.academy + ' · du ' + fr(y.start) + ' au ' + fr(y.end), ...toFix(y)]}
    >
      {children}
    </Card>
  )
}
function Facts({ year: y }: { year: Year }) {
  const facts: [IconName, string, string][] = [
    ['pin', 'Académie', y.academy],
    ['day', 'Rentrée des élèves', longDate(y.start)],
    ['flag', 'Dernier jour de classe', longDate(y.end)],
  ]
  return (
    <>
      <dl className="facts">
        {facts.map(([icon, name, value]) => (
          <div key={name} className="card">
            <dt>
              <Tile icon={icon} />
              {name}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {toFix(y).map((text) => (
        <p key={text}>{text}</p>
      ))}
    </>
  )
}

type Change = { years: Year[]; active?: number }
export type Picker = Window & {
  showDirectoryPicker?: (options: { mode: string }) => Promise<FileSystemDirectoryHandle>
}
export type YearStatus = { unsaved: boolean; pending: boolean; years: Year[] }

export function Years({ owner, folder, initial, tab: first = 3, onMove, onFailure, ref }: {
  owner: string
  folder: FileSystemDirectoryHandle
  initial: Year[]
  tab?: number
  onMove: (folder: FileSystemDirectoryHandle) => Promise<string>
  onFailure: () => void
  ref?: Ref<YearStatus>
}) {
  const [years, replace] = useState(initial)
  const [active, select] = useState(() => current(initial, new Date().toLocaleDateString('sv-SE')))
  const [edit, show] = useState<Year>()
  const [tab, go] = useState(first)
  const heading = useRef<HTMLHeadingElement>(null)
  const others = useRef<HTMLHeadingElement>(null)
  const [classDraft, draftClass] = useState<Classroom>()
  // Classe dont les horaires sont ouverts, et saisie en cours.
  const [hours, openHours] = useState<{ id: number; form?: HoursForm }>()
  const [pending, lock] = useState(false)
  const [failed, retry] = useState<Change>()
  const [conflict, setConflict] = useState(false)
  const [status, tell] = useState('')
  const [archives, toggle] = useState(false)
  useImperativeHandle(ref, () => ({ unsaved: Boolean(edit || classDraft || hours?.form || failed), pending, years }), [
    edit, classDraft, hours, failed, pending, years,
  ])
  const selected = years.find((y) => y.id === active)
  const classroom = selected?.classes.find((c) => c.id === selected.activeClass)
  const scheduled = selected?.classes.find((c) => c.id === hours?.id)
  const list = years.filter((y) => y.archived === archives)
  function display(change: Change) {
    replace(change.years)
    select(change.active)
    show(undefined)
    draftClass(undefined)
    openHours((open) => open && { id: open.id })
    retry(undefined)
    setConflict(false)
    toggle(false)
  }
  // À la fin de la création, ou après son abandon, reprendre au titre affiché.
  const left = useRef(false)
  useEffect(() => {
    if (!edit && left.current) (heading.current ?? others.current)?.focus()
    left.current = Boolean(edit)
  }, [edit])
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
        openHours(undefined)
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
    const lost = y.holidays?.length || y.publicHolidays?.length ? ' et son calendrier' : ''
    if (!confirm('Supprimer définitivement « ' + y.name + ' » n° ' + y.id + lost + ' ?')) return
    void write({ years: years.filter((o) => o.id !== y.id) })
  }
  const locked = pending || !!failed
  return (
    <section className="years" aria-label="Années scolaires">
      {selected && !edit && (
        <p>
          Année active · <strong>{selected.name}</strong>
          <br />
          Classe active · <strong>{classroom?.name ?? 'aucune'}</strong>
        </p>
      )}
      {edit ? (
        <YearSetup
          year={edit}
          busy={locked}
          onCreate={(y) => {
            go(3)
            update(y)
          }}
          onCancel={() => show(undefined)}
        />
      ) : (
        <>
          {selected && (
            <section className="year" aria-label={'Année ' + selected.name}>
              <h3 ref={heading} tabIndex={-1}>
                Année {selected.name}
              </h3>
              <Steps
                year={selected}
                at={tab}
                busy={locked || Boolean(classDraft || hours?.form)}
                onGo={(next) => {
                  tell('')
                  openHours(undefined)
                  go(next)
                }}
              />
              {tab === 1 && (
                <>
                  <Facts year={selected} />
                  <p>
                    L’année et ses jours non travaillés ne se modifient plus après leur création.{' '}
                    {removable(selected)
                      ? 'Pour corriger cette année, supprime-la puis crée-la à nouveau.'
                      : selected.classes.every(removableClass) &&
                        !selected.periods.length &&
                        'Supprime d’abord ses classes pour pouvoir supprimer l’année et la recréer.'}
                  </p>
                  <fieldset disabled={locked}>
                    {removable(selected) ? (
                      <Button variant="subtle" leftSection={<Icon name="trash" />} onClick={() => remove(selected)}>
                        Supprimer cette année vide
                      </Button>
                    ) : (
                      <Button
                        variant="subtle"
                        leftSection={<Icon name="archive" />}
                        onClick={() =>
                          write({ years: years.map((y) => (y.id === active ? { ...y, archived: true } : y)) })
                        }
                      >
                        Archiver cette année
                      </Button>
                    )}
                  </fieldset>
                </>
              )}
              {tab === 2 && <DaysOff key={selected.id} year={selected} />}
              {tab === 3 && (
                <>
                  {!scheduled && <ClassAdvice />}
                  {classDraft && (
                    <ClassEditor
                      year={selected}
                      draft={classDraft}
                      busy={locked}
                      onSave={updateYear}
                      onCancel={() => draftClass(undefined)}
                    />
                  )}
                  {scheduled && (
                    <ClassHours
                      year={selected}
                      classroom={scheduled}
                      form={hours?.form}
                      busy={locked}
                      onOpen={(form) => {
                        tell('')
                        openHours({ id: scheduled.id, form })
                      }}
                      onChange={(c) => updateYear(putClass(selected, c))}
                      onBack={() => {
                        tell('')
                        openHours(undefined)
                      }}
                    />
                  )}
                  <Classes
                    key={selected.id}
                    year={selected}
                    hidden={Boolean(classDraft || scheduled)}
                    busy={locked}
                    onEdit={(c) => {
                      tell('')
                      draftClass(c)
                    }}
                    onHours={(c) => {
                      tell('')
                      openHours({ id: c.id })
                    }}
                    onChange={updateYear}
                  />
                </>
              )}
            </section>
          )}
          {!classDraft && !scheduled && (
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
                    <Details key={y.id} year={y}>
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
                    </Details>
                  ))}
                {!archives && !selected && !list.length && (
                  <Note>
                    Trois étapes : l’année, les jours non travaillés, puis tes classes. Les dates officielles se remplissent
                    seules.
                  </Note>
                )}
                <div className="actions">
                {!archives && (
                  <Button
                    leftSection={<Icon name="plus" />}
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
                    leftSection={<Icon name={archives ? 'left' : 'archive'} />}
                    onClick={() => {
                      toggle(!archives)
                      tell('')
                      others.current?.focus()
                    }}
                  >
                    {archives ? 'Retour aux années' : 'Archives'}
                  </Button>
                )}
                </div>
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
