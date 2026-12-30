import { Button } from '@mantine/core'
import { Card, Tile } from '../ui/Card'
import { Icon, type IconName } from '../ui/Icon'
import { Note } from '../ui/Note'
import { longDate, short as fr } from './calendar'
import { ClassAdvice, Classes, ClassEditor } from './Classes'
import { ClassHours, type HoursForm } from './ClassHours'
import { DaysOff } from './YearCalendar'
import { Periods } from './Periods'
import { useScreen } from '../Workspace'
import { blank, Steps, YearSetup } from './YearSetup'
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import {
  current, outside, removable, putClass, removableClass, warnings, type Classroom, type ClassPeriod, type Year,
} from './model'
import { SaveConflict, type YearStore } from './store'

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

// Une modification porte sur une seule année.
// `closes` désigne la saisie de période que l’enregistrement termine.
type Change = { save: Year; closes?: string } | { remove: Year }
export type YearStatus = { unsaved: boolean; pending: boolean }

const today = () => new Date().toLocaleDateString('sv-SE')

export function Years({ store, initial, tab: first = 3, ref }: {
  store: YearStore
  initial: Year[]
  tab?: number
  ref?: Ref<YearStatus>
}) {
  const [years, replace] = useState(initial)
  const [active, select] = useState(() => current(initial, today()))
  const [edit, show] = useState<Year>()
  const [tab, go] = useState(first)
  const heading = useRef<HTMLHeadingElement>(null)
  const others = useRef<HTMLHeadingElement>(null)
  const reloaded = useRef(false)
  const [classDraft, draftClass] = useState<Classroom>()
  // Classe dont les horaires sont ouverts, et saisie en cours.
  const [hours, openHours] = useState<{ id: number; form?: HoursForm }>()
  const [pending, lock] = useState(false)
  const [failed, retry] = useState<Change>()
  const [conflict, setConflict] = useState(false)
  const [status, tell] = useState('')
  const [archives, toggle] = useState(false)
  // Périodes en cours de saisie, une par classe.
  const [periodDrafts, draftPeriods] = useState<Record<string, ClassPeriod>>({})
  const drafting = Object.keys(periodDrafts).length > 0
  useImperativeHandle(ref, () => ({ unsaved: Boolean(edit || classDraft || hours?.form || failed || drafting), pending }), [
    edit, classDraft, hours, failed, pending, drafting,
  ])
  const screen = useScreen()
  const grid = screen === 'grid'
  // Un succès appartient à l’écran où il a eu lieu.
  useEffect(() => tell((message) => (message === 'Enregistré' ? '' : message)), [grid])
  const toHours = useRef(false)
  useEffect(() => {
    if (screen !== 'settings' || !toHours.current) return
    toHours.current = false
    // Après le titre de l’écran, rejoindre celui des horaires.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('section[aria-label^="Horaires de"] h4')?.focus())
  }, [screen])
  const selected = years.find((y) => y.id === active)
  const classroom = selected?.classes.find((c) => c.id === selected.activeClass)
  const scheduled = selected?.classes.find((c) => c.id === hours?.id)
  const list = years.filter((y) => y.archived === archives)
  const periodKey = selected && classroom ? selected.id + ':' + classroom.id : ''
  function draftPeriod(period?: ClassPeriod) {
    tell('')
    draftPeriods(({ [periodKey]: _, ...others }) => (period ? { ...others, [periodKey]: period } : others))
  }
  // Retire la saisie enregistrée et celles des classes disparues.
  function keepDrafts(next: Year[], closes?: string) {
    const known = new Set(next.flatMap((y) => y.classes.map((c) => y.id + ':' + c.id)))
    draftPeriods((drafts) =>
      Object.fromEntries(Object.entries(drafts).filter(([key]) => key !== closes && known.has(key))),
    )
  }
  function display(next: Year[], selection?: number) {
    replace(next)
    select(selection)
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
  async function reload() {
    if (!failed || pending) return
    if (!confirm('Abandonner les modifications non enregistrées et recharger la version enregistrée ?')) return
    lock(true)
    try {
      const loaded = await store.load()
      openHours(undefined)
      draftPeriods({})
      display(loaded, current(loaded, today()))
      tell('Version enregistrée affichée.')
      reloaded.current = true
    } catch {
      tell('Rechargement impossible. Ta saisie reste dans cet onglet.')
    } finally {
      lock(false)
    }
  }
  // Le bouton de rechargement disparaît. Reprendre au titre affiché.
  useEffect(() => {
    if (pending || !reloaded.current) return
    reloaded.current = false
    ;(heading.current ?? others.current)?.focus()
  }, [pending])
  async function write(change: Change) {
    if (pending) return
    lock(true)
    tell('Enregistrement en cours…')
    try {
      if ('remove' in change) {
        await store.remove(change.remove)
        const left = years.filter((y) => y.key !== change.remove.key)
        display(left)
        keepDrafts(left)
      } else {
        const saved = await store.save(change.save)
        const known = years.some((y) => y.key === saved.key)
        const next = known ? years.map((y) => (y.key === saved.key ? saved : y)) : [...years, saved]
        display(next, saved.archived ? undefined : saved.id)
        keepDrafts(next, change.closes)
      }
      tell('Enregistré')
    } catch (error) {
      retry(change)
      if (error instanceof SaveConflict) {
        setConflict(true)
        tell('Cette année a changé ailleurs. Rien n’a été écrasé. Tes modifications restent affichées dans cet onglet.')
        return
      }
      tell('Échec de l’enregistrement. Ta saisie est conservée dans cet onglet. Vérifie ta connexion Internet, puis réessaie.')
    } finally {
      lock(false)
    }
  }
  function update(y: Year) {
    const alerts = warnings(years, y)
    if (alerts.length && !confirm(alerts.join(' ') + ' Continuer ?')) return
    void write({ save: y })
  }
  function updateYear(y: Year) {
    void write({ save: y })
  }
  function remove(y: Year) {
    const lost = y.holidays?.length || y.publicHolidays?.length ? ' et son calendrier' : ''
    if (!confirm('Supprimer définitivement « ' + y.name + ' » n° ' + y.id + lost + ' ?')) return
    void write({ remove: y })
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
      <div hidden={!grid}>
        <Periods
          year={edit ? undefined : selected}
          classroom={edit ? undefined : classroom}
          draft={periodDrafts[periodKey]}
          today={today()}
          busy={locked}
          onDraft={draftPeriod}
          onChange={(c, saved) =>
            void write({ save: putClass(selected!, c), closes: saved ? periodKey : undefined })
          }
          onHours={(c) => {
            tell('')
            go(3)
            // Ne pas remplacer une saisie d’horaires en cours.
            openHours((open) => (open?.form ? open : { id: c.id }))
            toHours.current = true
            window.location.hash = '#annee-et-classes'
          }}
        />
      </div>
      <div hidden={grid}>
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
                        onClick={() => write({ save: { ...selected, archived: true } })}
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
      </div>
      <p role="status">{status}</p>
      {conflict ? (
        <ConflictActions busy={pending} reload={reload} />
      ) : failed && (
        <Button disabled={pending} onClick={() => write(failed)}>
          Réessayer l’enregistrement
        </Button>
      )}
    </section>
  )
}

export function ConflictActions({ busy, reload }: { busy: boolean; reload: () => void }) {
  return (
    <div className="auth-form">
      <p>Recharge pour voir la version enregistrée, puis refais ta modification.</p>
      <Button disabled={busy} onClick={reload}>
        Abandonner mes modifications et recharger
      </Button>
    </div>
  )
}
