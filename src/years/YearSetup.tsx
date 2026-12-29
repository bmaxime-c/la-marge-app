import { Button, TextInput } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import {
  breakError, longDate, proposeHolidays, setException, short, status, toBreak, toHoliday, type Break,
} from './calendar'
import { ClassAdvice, ClassEditor, Classes } from './Classes'
import { ministry, schoolYear } from './ministry'
import { dates, newClass, type Classroom, type Holiday, type Year } from './model'
import { firstMonth, HolidayText, MonthCalendar } from './YearCalendar'

const academies = [
  'Aix-Marseille', 'Amiens', 'Besançon', 'Bordeaux', 'Clermont-Ferrand', 'Corse', 'Créteil', 'Dijon', 'Grenoble',
  'Lille', 'Limoges', 'Lyon', 'Montpellier', 'Nancy-Metz', 'Nantes', 'Nice', 'Normandie', 'Orléans-Tours', 'Paris',
  'Poitiers', 'Reims', 'Rennes', 'Strasbourg', 'Toulouse', 'Versailles',
]
export function blank(years: Year[]): Year {
  return {
    id: years.reduce((n, y) => Math.max(n, y.id + 1), 1),
    name: schoolYear(new Date().getFullYear()),
    academy: '',
    start: '',
    end: '',
    periods: [],
    classes: [],
    archived: false,
  }
}

// Les trois mêmes rubriques servent à créer l’année, puis à la consulter.
export function Steps({ year, at, creating, busy, onGo }: {
  year: Year
  at: number
  creating?: boolean
  busy?: boolean
  onGo: (step: number) => void
}) {
  const count = year.holidays?.length ?? 0
  const classes = year.classes.filter((c) => !c.archived)
  const dated = year.academy && year.start && year.end
  const steps = [
    ['Année', dated ? year.academy + ', du ' + short(year.start) + ' au ' + short(year.end) : 'À remplir'],
    ['Jours d’école', creating && at < 2 ? 'Ensuite'
      : (year.wednesday ? '4 jours et mercredi matin' : '4 jours') + ', vacances : ' + count],
    ['Classes', classes.length ? classes.map((c) => c.name).join(', ') : creating && at < 3 ? 'Pour finir' : 'Aucune classe'],
  ]
  return (
    <nav className="steps" aria-label={creating ? 'Étapes de création' : 'Rubriques de l’année'}>
      {steps.map(([name, detail], i) => (
        <button
          key={name}
          type="button"
          disabled={busy}
          aria-current={at === i + 1 ? (creating ? 'step' : 'true') : undefined}
          onClick={() => onGo(i + 1)}
        >
          {creating && (
            <span aria-hidden="true">
              {at > i + 1 ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <path d="M4 12L10 18L20 6" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
          )}
          <span>
            <strong>{name}</strong>
            <small>{detail}</small>
          </span>
        </button>
      ))}
    </nav>
  )
}

function HolidayForm({ year, value, onSave, onCancel, onRemove }: {
  year: Year
  value: Break
  onSave: (h: Holiday) => void
  onCancel: () => void
  onRemove?: () => void
}) {
  const [draft, set] = useState(value)
  const [error, report] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.focus(), [])
  function change(next: Partial<Break>) {
    set({ ...draft, ...next })
    report(undefined)
  }
  return (
    <form
      noValidate
      className="classes"
      aria-label={value.name || 'Nouvelles vacances'}
      onSubmit={(e) => {
        e.preventDefault()
        const problem = breakError(year, draft)
        report(problem)
        if (problem) field.current?.focus()
        else onSave(toHoliday(draft))
      }}
    >
      <TextInput
        ref={field}
        classNames={{ input: 'mantine-focus-always' }}
        required
        label="Nom des vacances"
        value={draft.name}
        error={error}
        errorProps={{ role: 'alert' }}
        onChange={(e) => change({ name: e.target.value })}
      />
      <TextInput
        classNames={{ input: 'mantine-focus-always' }}
        required
        type="date"
        label="Premier jour sans classe"
        value={draft.start}
        onChange={(e) => change({ start: e.target.value })}
      />
      <TextInput
        classNames={{ input: 'mantine-focus-always' }}
        required
        type="date"
        label="Reprise le"
        value={draft.back}
        onChange={(e) => change({ back: e.target.value })}
      />
      <Button type="submit" variant="outline">
        Valider ces vacances
      </Button>
      <Button type="button" variant="subtle" onClick={onCancel}>
        Annuler
      </Button>
      {onRemove && (
        <Button type="button" variant="subtle" onClick={onRemove}>
          Retirer ces vacances
        </Button>
      )}
    </form>
  )
}

type Proposal = Pick<Year, 'start' | 'end'> & { holidays: Holiday[] }
const settings = ({ start, end, holidays = [] }: Partial<Year>) => JSON.stringify([start, end, holidays])

export function YearSetup({ year, step: initial = 1, busy, onCreate, onCancel }: {
  year: Year
  step?: number
  busy: boolean
  onCreate: (y: Year) => void
  onCancel: () => void
}) {
  const [draft, set] = useState(year)
  const [step, go] = useState(initial)
  const [loading, wait] = useState(false)
  const [message, report] = useState('')
  const [wrong, point] = useState<{ field: string; text: string }>()
  const [official, keep] = useState<Proposal>({ start: '', end: '', holidays: [] })
  const [month, show] = useState(() => (year.start && year.end ? year.start.slice(0, 7) : ''))
  const [day, pick] = useState('')
  // Vacances ouvertes en saisie. -1 pour un ajout.
  const [editing, edit] = useState<number>()
  const [classDraft, draftClass] = useState<Classroom>()
  const root = useRef<HTMLDivElement>(null)
  const target = useRef<string | undefined>('title')
  const request = useRef(0)
  // L’élément visé peut apparaître avec le rendu suivant.
  useEffect(() => {
    if (!target.current) return
    root.current?.querySelector<HTMLElement>('[data-focus="' + target.current + '"]')?.focus()
    target.current = undefined
  })
  const holidays = draft.holidays ?? []
  const exceptions = draft.exceptions ?? []
  const number = Number(draft.name.slice(0, 4))
  const change = (next: Partial<Year>) => set((d) => ({ ...d, ...next }))

  async function suggest(academy: string, first: number) {
    const corrected = settings(draft) !== settings(official) || (first !== number && exceptions.length > 0)
    if (corrected && !confirm('Remplacer les dates et les vacances que tu as corrigées ?')) return
    const turn = ++request.current
    const found: Proposal = { start: '', end: '', holidays: [] }
    // Les jours changés appartiennent à une année précise.
    const base = { academy, name: schoolYear(first), exceptions: first === number ? exceptions : [] }
    change({ ...base, ...found })
    keep(found)
    point(undefined)
    report('')
    if (!academy) return wait(false)
    wait(true)
    try {
      const rows = await ministry(academy, first)
      Object.assign(found, dates(rows, first), { holidays: proposeHolidays(rows, first) })
      if (turn !== request.current) return
      report(
        found.start && found.end && found.holidays.length
          ? 'Dates officielles de l’académie de ' + academy + '. Corrige-les si besoin. Vacances trouvées : ' +
            found.holidays.length + ', à vérifier à l’étape suivante.'
          : 'Calendrier incomplet. Saisis les dates manquantes. Les vacances se complètent à l’étape suivante.',
      )
    } catch {
      if (turn !== request.current) return
      report('Calendrier indisponible. Saisis les deux dates. Les vacances s’ajoutent à l’étape suivante.')
    }
    change(found)
    keep(found)
    wait(false)
  }

  function refuse(field: string, text: string) {
    target.current = field
    point({ field, text })
  }
  function move(to: number) {
    if (loading) return
    point(undefined)
    if (to > step) {
      if (!draft.academy) return refuse('academy', 'Choisis ton académie.')
      if (!draft.start) return refuse('start', 'Indique la rentrée des élèves.')
      if (!draft.end) return refuse('end', 'Indique le dernier jour de classe.')
      if (draft.start >= draft.end) return refuse('end', 'Le dernier jour doit être après la rentrée.')
    }
    if (to === step) return
    if (editing !== undefined || classDraft) return refuse('pending', 'Valide ou annule d’abord la saisie ouverte.')
    if (to === 2) show(month >= draft.start.slice(0, 7) && month <= draft.end.slice(0, 7) ? month : firstMonth(draft, draft.start))
    if (to === 3 && !draft.classes.length) draftClass(newClass(draft))
    pick('')
    report('')
    target.current = 'title'
    go(to)
  }
  function closeHoliday(next: Holiday[], focus: string) {
    target.current = focus
    change({ holidays: next })
    edit(undefined)
    point(undefined)
  }
  function saveHoliday(index: number, h: Holiday) {
    const next = [...holidays.filter((_, i) => i !== index), h].sort((a, b) => a.start.localeCompare(b.start))
    closeHoliday(next, 'holiday-' + next.indexOf(h))
  }
  const form = (index: number, value: Break) => (
    <HolidayForm
      year={draft}
      value={value}
      onSave={(h) => saveHoliday(index, h)}
      onCancel={() => closeHoliday(holidays, index < 0 ? 'add' : 'holiday-' + index)}
      onRemove={index < 0 ? undefined : () => closeHoliday(holidays.filter((_, i) => i !== index), 'add')}
    />
  )
  function openHoliday(index: number) {
    const h = holidays[index]
    if (h && h.start >= draft.start && h.start <= draft.end) show(h.start.slice(0, 7))
    pick('')
    edit(index)
  }
  const chosen = day ? status(draft, day) : undefined
  const outside = day < draft.start || day > draft.end
  const decided = exceptions.some((e) => e.date === day)
  const title = (text: string) => (
    <h4 data-focus="title" tabIndex={-1}>
      {text}
    </h4>
  )

  return (
    <div className="setup" ref={root}>
      <h3>Nouvelle année {draft.academy && draft.name}</h3>
      <Steps year={draft} at={step} creating busy={busy} onGo={move} />
      <fieldset className="classes" disabled={busy}>
        {wrong?.field === 'pending' && (
          <p role="alert" data-focus="pending" tabIndex={-1}>
            {wrong.text}
          </p>
        )}
        {step === 1 && (
          <>
            {title('Quelle année, et où ?')}
            <label>
              Année scolaire
              <select value={number} onChange={(e) => suggest(draft.academy, Number(e.target.value))}>
                {Array.from({ length: 31 }, (_, i) => new Date().getFullYear() - 15 + i).map((n) => (
                  <option key={n} value={n}>
                    {schoolYear(n)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Académie
              <select
                required
                data-focus="academy"
                aria-invalid={wrong?.field === 'academy' || undefined}
                aria-describedby={wrong?.field === 'academy' ? 'academy-error' : undefined}
                value={draft.academy}
                onChange={(e) => suggest(e.target.value, number)}
              >
                <option value="">Choisir une académie</option>
                {academies.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {wrong?.field === 'academy' && (
              <p role="alert" id="academy-error">
                {wrong.text}
              </p>
            )}
            <div role="status">
              {loading
                ? 'Recherche des dates officielles…'
                : draft.academy
                  ? message
                  : 'Choisis ton académie. Les dates officielles se rempliront seules.'}
            </div>
            {draft.academy && !loading && (
              <>
                {message && !official.start && (
                  <Button variant="outline" onClick={() => suggest(draft.academy, number)}>
                    Chercher à nouveau les dates officielles
                  </Button>
                )}
                {(['start', 'end'] as const).map((field) => (
                  <TextInput
                    key={field}
                    classNames={{ input: 'mantine-focus-always' }}
                    required
                    type="date"
                    data-focus={field}
                    label={field === 'start' ? 'Rentrée des élèves' : 'Dernier jour de classe'}
                    value={draft[field]}
                    error={wrong?.field === field && wrong.text}
                    errorProps={{ role: 'alert' }}
                    onChange={(e) => {
                      change({ [field]: e.target.value })
                      point(undefined)
                    }}
                  />
                ))}
              </>
            )}
          </>
        )}
        {step === 2 && (
          <>
            {title('Quels jours y a-t-il école ?')}
            <p>
              Ces jours sont communs à toutes les classes de l’année. L’emploi du temps se construit ailleurs.
            </p>
            <label className="keep">
              <input
                type="checkbox"
                checked={Boolean(draft.wednesday)}
                onChange={(e) => change({ wednesday: e.target.checked })}
              />
              Il y a école le mercredi matin
            </label>
            <div className="columns">
              <section aria-label="Vacances">
                <h4>Vacances</h4>
                {!holidays.length && editing === undefined && <p>Aucunes vacances pour l’instant.</p>}
                <ul className="holidays">
                  {holidays.map((h, i) => (
                    <li key={h.start + h.end + i}>
                      {editing === i ? (
                        form(i, toBreak(draft, h))
                      ) : (
                        <>
                          <HolidayText year={draft} holiday={h} />
                          {editing === undefined && (
                            <Button variant="subtle" data-focus={'holiday-' + i} onClick={() => openHoliday(i)}>
                              Modifier {h.name}
                            </Button>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                {editing === -1 && form(-1, { name: '', start: '', back: '' })}
                {editing === undefined && (
                  <Button variant="outline" data-focus="add" onClick={() => openHoliday(-1)}>
                    Ajouter des vacances
                  </Button>
                )}
                {editing === undefined && official.holidays.length > 0 &&
                  JSON.stringify(holidays) !== JSON.stringify(official.holidays) && (
                    <Button
                      variant="subtle"
                      onClick={() => {
                        if (confirm('Remplacer toutes les vacances par celles du ministère ?'))
                          closeHoliday(official.holidays, 'add')
                      }}
                    >
                      Reprendre les vacances officielles
                    </Button>
                  )}
              </section>
              <section aria-label="Calendrier du mois">
                <MonthCalendar
                  year={draft}
                  month={month}
                  picked={day}
                  onPick={pick}
                  onMonth={(m) => {
                    show(m)
                    pick('')
                  }}
                />
                <div aria-live="polite">
                  {chosen ? longDate(day) + ' · ' + chosen.reason : 'Clique sur un jour pour le fermer ou l’ouvrir.'}
                </div>
                {chosen && !outside && !decided && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      target.current = 'exception-' + day
                      change(setException(draft, day, chosen.kind === 'off'))
                    }}
                  >
                    {chosen.kind === 'off' ? 'Ouvrir' : 'Fermer'} le {longDate(day)}
                  </Button>
                )}
                {exceptions.length > 0 && (
                  <>
                    <h4>Jours changés</h4>
                    <ul>
                      {exceptions.map((e) => (
                        <li key={e.date}>
                          {longDate(e.date) + ' · ' + (e.open ? 'ouvert' : 'fermé')}
                          <Button
                            variant="subtle"
                            data-focus={'exception-' + e.date}
                            onClick={() => {
                              target.current = 'title'
                              change(setException(draft, e.date))
                            }}
                          >
                            Rétablir le {longDate(e.date)}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </fieldset>
      {step === 3 && (
        <>
          {title('Quelles sont tes classes ?')}
          <ClassAdvice />
          {classDraft && (
            <ClassEditor
              year={draft}
              draft={classDraft}
              busy={busy}
              onSave={(y) => {
                set(y)
                draftClass(undefined)
                point(undefined)
              }}
              onCancel={() => {
                draftClass(undefined)
                point(undefined)
              }}
            />
          )}
          <Classes year={draft} creating hidden={Boolean(classDraft)} busy={busy} onEdit={draftClass} onChange={set} />
        </>
      )}
      {editing === undefined && !classDraft && (
        <fieldset className="classes setup-end" disabled={busy}>
          {step === 3 && (
            <p>
              Vérifie bien. Une fois créée, l’année et ses jours d’école ne se modifient plus. Tes classes, si.
            </p>
          )}
          <Button onClick={() => (step === 3 ? onCreate(draft) : move(step + 1))}>
            {['Continuer vers les jours d’école', 'Continuer vers les classes', 'Créer l’année'][step - 1]}
          </Button>
          {step > 1 && (
            <Button variant="outline" onClick={() => move(step - 1)}>
              Étape précédente
            </Button>
          )}
          <Button
            variant="subtle"
            onClick={() => {
              if (!draft.academy || confirm('Abandonner la création de cette année ?')) onCancel()
            }}
          >
            Annuler la création
          </Button>
        </fieldset>
      )}
    </div>
  )
}
