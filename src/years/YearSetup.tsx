import { Button, TextInput } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { Tile } from '../ui/Card'
import { Icon, IconButton, type IconName } from '../ui/Icon'
import { Note } from '../ui/Note'
import { Select } from '../ui/Select'
import {
  breakError, nationalHolidays, proposeHolidays, publicError, short, toBreak, toHoliday, type Break,
} from './calendar'
import { ClassAdvice, ClassEditor, Classes } from './Classes'
import { ministry, schoolYear } from './ministry'
import { dates, newClass, type Classroom, type Holiday, type PublicHoliday, type Year } from './model'
import { firstMonth, HolidayCard, MonthCalendar, PublicCard, publicsOf } from './YearCalendar'

const academies = [
  'Aix-Marseille', 'Amiens', 'Besançon', 'Bordeaux', 'Clermont-Ferrand', 'Corse', 'Créteil', 'Dijon', 'Grenoble',
  'Lille', 'Limoges', 'Lyon', 'Montpellier', 'Nancy-Metz', 'Nantes', 'Nice', 'Normandie', 'Orléans-Tours', 'Paris',
  'Poitiers', 'Reims', 'Rennes', 'Strasbourg', 'Toulouse', 'Versailles',
]
export function blank(years: Year[]): Year {
  return {
    // La clé reste la même entre deux essais : réessayer ne crée pas de doublon.
    key: crypto.randomUUID(),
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

const pictures: IconName[] = ['pin', 'day', 'people']
// Les trois mêmes rubriques servent à créer l’année, puis à la consulter.
export function Steps({ year, at, creating, busy, onGo }: {
  year: Year
  at: number
  creating?: boolean
  busy?: boolean
  onGo: (step: number) => void
}) {
  const classes = year.classes.filter((c) => !c.archived)
  const dated = year.academy && year.start && year.end
  const steps = [
    ['Année', dated ? year.academy + ', du ' + short(year.start) + ' au ' + short(year.end) : 'À remplir'],
    ['Jours non travaillés', creating && at < 2 ? 'Ensuite'
      : year.custom ? 'Dates personnalisées' : 'Aucune date personnalisée'],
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
          <Tile icon={creating && at > i + 1 ? 'check' : pictures[i]!} />
          <span>
            <strong>{name}</strong>
            <small>{detail}</small>
          </span>
        </button>
      ))}
    </nav>
  )
}

// Saisie de vacances ou d’un jour férié : un nom, puis une ou deux dates.
function DatesForm<T extends { name: string }>({ title, nameLabel, dates: fields, what, value, check, onSave, onCancel, onRemove }: {
  title: string
  nameLabel: string
  dates: [Exclude<keyof T, 'name'> & string, string][]
  what: string
  value: T
  check: (draft: T) => string | undefined
  onSave: (draft: T) => void
  onCancel: () => void
  onRemove?: () => void
}) {
  const [draft, set] = useState(value)
  const [error, report] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.focus(), [])
  function change(key: string, text: string) {
    set({ ...draft, [key]: text })
    report(undefined)
  }
  return (
    <form
      noValidate
      className="classes card-form"
      aria-label={value.name || title}
      onSubmit={(e) => {
        e.preventDefault()
        const problem = check(draft)
        report(problem)
        if (problem) field.current?.focus()
        else onSave({ ...draft, name: draft.name.trim() })
      }}
    >
      <TextInput
        ref={field}
        required
        label={nameLabel}
        value={draft.name}
        error={error}
        onChange={(e) => change('name', e.target.value)}
      />
      <div className="pair">
        {fields.map(([key, label]) => (
          <TextInput
            key={key}
            required
            type="date"
            label={label}
            value={String(draft[key])}
            onChange={(e) => change(key, e.target.value)}
          />
        ))}
      </div>
      <div className="actions">
        <Button type="submit" leftSection={<Icon name="check" />}>
          Valider {what}
        </Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
        {onRemove && (
          <Button type="button" variant="subtle" leftSection={<Icon name="trash" />} onClick={onRemove}>
            Retirer {what}
          </Button>
        )}
      </div>
    </form>
  )
}

type Proposal = Pick<Year, 'start' | 'end'> & { holidays: Holiday[] }
// Saisie ouverte. -1 pour un ajout. `from` désigne la commande qui retrouve le focus.
type Editing = { from: string; index: number } & ({ kind: 'holiday'; value: Break } | { kind: 'public'; value: PublicHoliday })
const byDate = <T,>(list: T[], key: (item: T) => string) => [...list].sort((a, b) => key(a).localeCompare(key(b)))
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
  const [editing, edit] = useState<Editing>()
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
  const publics = publicsOf(draft)
  const national = nationalHolidays(draft)
  const number = Number(draft.name.slice(0, 4))
  const ownPublics = JSON.stringify(publics) !== JSON.stringify(national)
  const ownHolidays = JSON.stringify(holidays) !== JSON.stringify(official.holidays)
  // Dates différentes des dates officielles. Le repère s’enregistre avec l’année.
  const custom = ownHolidays || ownPublics
  const change = (next: Partial<Year>) => set((d) => ({ ...d, ...next }))

  async function suggest(academy: string, first: number) {
    const corrected = settings(draft) !== settings(official) || ownPublics
    if (corrected && !confirm('Remplacer les dates, les vacances et les jours fériés que tu as corrigés ?')) return
    const turn = ++request.current
    const found: Proposal = { start: '', end: '', holidays: [] }
    const base = { academy, name: schoolYear(first), publicHolidays: undefined }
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
    if (editing || classDraft) return refuse('pending', 'Valide ou annule d’abord la saisie ouverte.')
    if (to === 2) show(month >= draft.start.slice(0, 7) && month <= draft.end.slice(0, 7) ? month : firstMonth(draft, draft.start))
    if (to === 3 && !draft.classes.length) draftClass(newClass(draft))
    report('')
    target.current = 'title'
    go(to)
  }
  const inYear = (day: string) => day >= draft.start && day <= draft.end
  function open(next: Editing) {
    const day = next.kind === 'holiday' ? next.value.start : next.value.date
    if (day && inYear(day)) show(day.slice(0, 7))
    edit(next)
  }
  function close(next: Partial<Year>, focus: string) {
    target.current = focus
    change(next)
    edit(undefined)
    point(undefined)
  }
  // Sans valeur, retire l’élément.
  function saveHoliday(index: number, value?: Holiday) {
    const others = holidays.filter((_, i) => i !== index)
    if (!value) return close({ holidays: others }, 'add-holiday')
    const next = byDate([...others, value], (h) => h.start)
    close({ holidays: next }, 'holiday-' + next.indexOf(value))
  }
  function savePublic(index: number, value?: PublicHoliday) {
    const others = publics.filter((_, i) => i !== index)
    if (!value) return close({ publicHolidays: others }, 'add-public')
    const next = byDate([...others, value], (h) => h.date)
    close({ publicHolidays: next }, 'public-' + next.indexOf(value))
  }
  function restore() {
    // Sans réponse du ministère, il n’y a pas de vacances officielles à reprendre.
    const known = official.holidays.length > 0
    const question = known
      ? 'Remplacer toutes les vacances et tous les jours fériés par les dates officielles ?'
      : 'Remplacer tous les jours fériés par ceux du calendrier national ? Tes vacances ne changent pas.'
    if (confirm(question)) close({ publicHolidays: undefined, ...(known && { holidays: official.holidays }) }, 'add-holiday')
  }
  function form() {
    if (!editing) return null
    const { from, index } = editing
    const common = { onCancel: () => close({}, from) }
    return editing.kind === 'holiday' ? (
      <DatesForm
        {...common}
        title="Nouvelles vacances"
        nameLabel="Nom des vacances"
        what="ces vacances"
        dates={[['start', 'Premier jour sans classe'], ['back', 'Reprise le']]}
        value={editing.value}
        check={(b) => breakError(draft, b, holidays.filter((_, i) => i !== index))}
        onSave={(b) => saveHoliday(index, toHoliday(b))}
        onRemove={index < 0 ? undefined : () => saveHoliday(index)}
      />
    ) : (
      <DatesForm
        {...common}
        title="Nouveau jour férié"
        nameLabel="Nom du jour férié"
        what="ce jour férié"
        dates={[['date', 'Date']]}
        value={editing.value}
        check={(h) => publicError(draft, h, publics[index])}
        onSave={(h) => savePublic(index, h)}
        onRemove={index < 0 ? undefined : () => savePublic(index)}
      />
    )
  }
  const opened = (kind: Editing['kind'], index: number) => editing?.kind === kind && editing.index === index
  const pencil = (name: string, next: Omit<Editing, 'from'> & Pick<Editing, 'kind'>) => {
    const from = next.kind + '-' + next.index
    return (
      !editing && (
        <IconButton icon="pencil" label={'Modifier ' + name} hint="Modifier" data-focus={from}
          onClick={() => open({ ...next, from } as Editing)} />
      )
    )
  }
  const title = (text: string) => (
    <h4 data-focus="title" tabIndex={-1}>
      {text}
    </h4>
  )

  return (
    <div className="setup" ref={root}>
      <h3>Nouvelle année {draft.academy && draft.name}</h3>
      <Steps year={{ ...draft, custom }} at={step} creating busy={busy} onGo={move} />
      <fieldset className="classes" disabled={busy}>
        {wrong?.field === 'pending' && (
          <p role="alert" data-focus="pending" tabIndex={-1}>
            {wrong.text}
          </p>
        )}
        {step === 1 && (
          <>
            {title('Quelle année, et où ?')}
            <div className="pair">
              <Select label="Année scolaire" value={number} onChange={(e) => suggest(draft.academy, Number(e.target.value))}>
                {Array.from({ length: 31 }, (_, i) => new Date().getFullYear() - 15 + i).map((n) => (
                  <option key={n} value={n}>
                    {schoolYear(n)}
                  </option>
                ))}
              </Select>
              <Select
                label="Académie"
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
              </Select>
            </div>
            {wrong?.field === 'academy' && (
              <p role="alert" id="academy-error">
                {wrong.text}
              </p>
            )}
            <Note
              role="status"
              good={!!draft.academy && !loading && !!official.start}
              icon={loading ? 'refresh' : draft.academy && official.start ? 'check' : 'bulb'}
            >
              {loading
                ? 'Recherche des dates officielles…'
                : draft.academy
                  ? message
                  : 'Choisis ton académie. Les dates officielles se rempliront seules.'}
            </Note>
            {draft.academy && !loading && (
              <>
                {message && !official.start && (
                  <Button variant="outline" leftSection={<Icon name="refresh" />} onClick={() => suggest(draft.academy, number)}>
                    Chercher à nouveau les dates officielles
                  </Button>
                )}
                <div className="pair">
                {(['start', 'end'] as const).map((field) => (
                  <TextInput
                    key={field}
                    required
                    type="date"
                    data-focus={field}
                    label={field === 'start' ? 'Rentrée des élèves' : 'Dernier jour de classe'}
                    value={draft[field]}
                    error={wrong?.field === field && wrong.text}
                    onChange={(e) => {
                      change({ [field]: e.target.value })
                      point(undefined)
                    }}
                  />
                ))}
                </div>
              </>
            )}
          </>
        )}
        {step === 2 && (
          <>
            {title('Quels jours ne sont pas travaillés ?')}
            <p>
              Ajoute les jours qui manquent aux dates officielles, par exemple une particularité régionale. Ils valent
              pour toutes les classes. Tu choisiras ensuite les jours et les horaires de chaque classe.
            </p>
            <div className="columns">
              <div>
                <section aria-label="Vacances">
                  <h4>Vacances</h4>
                  {!holidays.length && !editing && <p>Aucunes vacances pour l’instant.</p>}
                  <ul className="cards">
                    {holidays.map((h, i) => (
                      <li key={h.start + h.end + i}>
                        {opened('holiday', i) ? form() : (
                          <HolidayCard year={draft} holiday={h}>
                            {pencil(h.name, { kind: 'holiday', index: i, value: toBreak(draft, h) })}
                          </HolidayCard>
                        )}
                      </li>
                    ))}
                  </ul>
                  {opened('holiday', -1) && form()}
                  {!editing && (
                    <div className="actions">
                      <Button
                        variant="outline"
                        leftSection={<Icon name="plus" />}
                        data-focus="add-holiday"
                        onClick={() => open({ kind: 'holiday', index: -1, value: { name: '', start: '', back: '' }, from: 'add-holiday' })}
                      >
                        Ajouter des vacances
                      </Button>
                    </div>
                  )}
                </section>
                <section aria-label="Jours fériés">
                  <h4>Jours fériés</h4>
                  {!publics.length && !editing && <p>Aucun jour férié.</p>}
                  <ul className="cards">
                    {publics.map((h, i) => (
                      <li key={h.date}>
                        {opened('public', i) ? form() : (
                          <PublicCard holiday={h}>{pencil(h.name, { kind: 'public', index: i, value: h })}</PublicCard>
                        )}
                      </li>
                    ))}
                  </ul>
                  {opened('public', -1) && form()}
                  {!editing && (
                    <div className="actions">
                      <Button
                        variant="outline"
                        leftSection={<Icon name="plus" />}
                        data-focus="add-public"
                        onClick={() => open({ kind: 'public', index: -1, value: { name: '', date: '' }, from: 'add-public' })}
                      >
                        Ajouter un jour férié
                      </Button>
                      {(ownPublics || (ownHolidays && official.holidays.length > 0)) && (
                        <Button variant="subtle" leftSection={<Icon name="refresh" />} onClick={restore}>
                          Rétablir les dates officielles
                        </Button>
                      )}
                    </div>
                  )}
                </section>
              </div>
              <section aria-label="Calendrier du mois">
                <Note>
                  {editing
                    ? 'Valide ou annule la saisie ouverte pour choisir d’autres jours.'
                    : 'Clique sur un jour pour ajouter un jour férié. Fais glisser la souris sur plusieurs jours pour ajouter des vacances.'}
                </Note>
                <MonthCalendar
                  year={draft}
                  month={month}
                  onMonth={show}
                  onDay={editing ? undefined : (date) =>
                    open({ kind: 'public', index: -1, value: { name: '', date }, from: 'day-' + date })}
                  onRange={editing ? undefined : (start, end) =>
                    open({ kind: 'holiday', index: -1, value: toBreak(draft, { name: '', start, end }), from: 'add-holiday' })}
                />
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
      {!editing && !classDraft && (
        <fieldset className="classes setup-end" disabled={busy}>
          {step === 3 && (
            <Note>Vérifie bien. Une fois créée, l’année et ses jours non travaillés ne se modifient plus. Tes classes, si.</Note>
          )}
          <div className="actions">
          <Button
            leftSection={step === 3 ? <Icon name="check" /> : undefined}
            rightSection={step < 3 ? <Icon name="right" /> : undefined}
            onClick={() => (step === 3 ? onCreate({ ...draft, publicHolidays: publics, custom }) : move(step + 1))}
          >
            {['Continuer vers les jours non travaillés', 'Continuer vers les classes', 'Créer l’année'][step - 1]}
          </Button>
          {step > 1 && (
            <Button variant="outline" leftSection={<Icon name="left" />} onClick={() => move(step - 1)}>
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
          </div>
        </fieldset>
      )}
    </div>
  )
}
