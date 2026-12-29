import { Button, TextInput } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import {
  available, capital, dayError, labels, list, range, setHours, targets, weekHours, workdays, type Problem,
} from './hours'
import { duration } from '../ui/duration'
import type { Year, Classroom, DayHours, Slot, Weekday } from './model'

export type HoursForm = { day: Weekday; copy: boolean }
const empty: Slot = { start: '', end: '' }

function Summary({ hours }: { hours: DayHours }) {
  const { recesses, lunch } = hours
  return (
    <>
      {range(hours)} · {duration(available(hours))} disponibles
      <br />
      {recesses.length
        ? (recesses.length > 1 ? 'Récréations ' : 'Récréation ') + recesses.map(range).join(', ')
        : 'Sans récréation'}
      {lunch ? ' · Pause méridienne ' + range(lunch) : ' · Sans pause méridienne'}
    </>
  )
}

function Times({ names, field, value, error, onChange }: {
  names: [string, string]
  field: Problem['field']
  value: Slot
  error?: Problem
  onChange: (value: Slot) => void
}) {
  const input = { classNames: { input: 'mantine-focus-always' }, required: true, type: 'time' }
  return (
    <>
      <TextInput
        {...input}
        label={names[0]}
        data-field={field}
        value={value.start}
        error={error?.field === field && error.text}
        errorProps={{ role: 'alert' }}
        onChange={(e) => onChange({ ...value, start: e.target.value })}
      />
      <TextInput
        {...input}
        label={names[1]}
        value={value.end}
        onChange={(e) => onChange({ ...value, end: e.target.value })}
      />
    </>
  )
}

function DayEditor({ day, stored, onSave, onCancel }: {
  day: Weekday
  stored?: DayHours
  onSave: (hours: DayHours) => void
  onCancel: () => void
}) {
  const [draft, set] = useState<DayHours>(stored ?? { ...empty, recesses: [] })
  const [error, report] = useState<Problem>()
  const form = useRef<HTMLFormElement>(null)
  // Champ à atteindre à l’ouverture, après un ajout, un retrait ou une erreur.
  const target = useRef<Problem['field'] | 'add' | undefined>('day')
  useEffect(() => {
    if (target.current === undefined) return
    form.current?.querySelector<HTMLElement>('[data-field="' + target.current + '"]')?.focus()
    target.current = undefined
  }, [draft, error])
  function change(value: Partial<DayHours>, focus?: Problem['field'] | 'add') {
    target.current = focus
    report(undefined)
    set({ ...draft, ...value })
  }
  const { recesses, lunch } = draft
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const problem = dayError(day, draft)
        target.current = problem?.field
        report(problem)
        if (!problem) onSave(draft)
      }}
    >
      <fieldset className="classes">
        <legend>Horaires du {labels[day]}</legend>
        <Times
          names={['Début de la journée', 'Fin de la journée']}
          field="day"
          value={draft}
          error={error}
          onChange={(value) => change(value)}
        />
        {recesses.map((recess, i) => (
          <div key={i} role="group" aria-label={'Récréation ' + (i + 1)}>
            <Times
              names={['Début de la récréation ' + (i + 1), 'Fin de la récréation ' + (i + 1)]}
              field={i}
              value={recess}
              error={error}
              onChange={(value) => change({ recesses: recesses.map((r, n) => (n === i ? value : r)) })}
            />
            <Button
              type="button"
              variant="subtle"
              onClick={() => change({ recesses: recesses.filter((_, n) => n !== i) }, 'add')}
            >
              Retirer la récréation {i + 1}
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          data-field="add"
          onClick={() => change({ recesses: [...recesses, empty] }, recesses.length)}
        >
          Ajouter une récréation
        </Button>
        <label className="keep">
          <input
            type="checkbox"
            checked={Boolean(lunch)}
            onChange={(e) => change({ lunch: e.target.checked ? (stored?.lunch ?? empty) : undefined })}
          />
          Pause méridienne
        </label>
        {lunch && (
          <Times
            names={['Début de la pause méridienne', 'Fin de la pause méridienne']}
            field="lunch"
            value={lunch}
            error={error}
            onChange={(value) => change({ lunch: value })}
          />
        )}
        <p role="status">
          {dayError(day, draft)
            ? 'Le temps disponible s’affiche une fois les heures complètes et cohérentes.'
            : duration(available(draft)) + ' disponibles hors pauses'}
        </p>
        <Button type="submit">Enregistrer les horaires du {labels[day]}</Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
      </fieldset>
    </form>
  )
}

function CopyForm({ year, classroom, day, hours, onSave, onCancel }: {
  year: Year
  classroom: Classroom
  day: Weekday
  hours: DayHours
  onSave: (days: Weekday[]) => void
  onCancel: () => void
}) {
  const days = targets(year, day)
  const [chosen, choose] = useState(() => days.filter((d) => !classroom.hours?.[d]))
  const [error, report] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const focus = () => form.current?.querySelector('input')?.focus()
  useEffect(focus, [])
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault()
        report(!chosen.length)
        if (!chosen.length) return focus()
        const replaced = chosen.filter((d) => classroom.hours?.[d])
        const question =
          'Remplacer les horaires enregistrés (' + list(replaced) + ') par ceux du ' + labels[day] + ', ' + range(hours) + ' ?'
        if (!replaced.length || confirm(question)) onSave(chosen)
      }}
    >
      <fieldset className="classes" aria-describedby={error ? 'copy-error' : undefined}>
        <legend>Recopier les horaires du {labels[day]}</legend>
        <p>
          <Summary hours={hours} />
        </p>
        {days.map((d) => {
          const current = classroom.hours?.[d]
          return (
            <label key={d} className="keep">
              <input
                type="checkbox"
                checked={chosen.includes(d)}
                onChange={(e) => {
                  report(false)
                  choose(days.filter((o) => (o === d ? e.target.checked : chosen.includes(o))))
                }}
              />
              {capital(labels[d]) + ' · ' + (current ? 'remplace ' + range(current) : 'à renseigner')}
            </label>
          )
        })}
        {error && (
          <p id="copy-error" role="alert">
            Choisis au moins un jour.
          </p>
        )}
        <Button type="submit">Recopier sur les jours choisis</Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
      </fieldset>
    </form>
  )
}

export function ClassHours({ year, classroom, open, busy, onOpen, onChange }: {
  year: Year
  classroom: Classroom
  open?: HoursForm
  busy: boolean
  onOpen: (form?: HoursForm) => void
  onChange: (c: Classroom) => void
}) {
  const section = useRef<HTMLElement>(null)
  const origin = useRef<HoursForm>(undefined)
  // Le formulaire remplace la liste. Rendre ensuite le focus au bouton qui l’a ouvert.
  useEffect(() => {
    if (open) origin.current = open
    else if (origin.current && !busy) {
      const { copy, day } = origin.current
      section.current?.querySelector<HTMLElement>('[data-open="' + (copy ? 'copy-' : 'edit-') + day + '"]')?.focus()
      origin.current = undefined
    }
  }, [open, busy])

  const { minutes, missing } = weekHours(year, classroom)
  const stored = open && classroom.hours?.[open.day]
  return (
    <section ref={section} aria-label={'Horaires de ' + classroom.name}>
      <h4>Horaires habituels · {classroom.name}</h4>
      <fieldset className="classes" disabled={busy}>
        {open?.copy && stored ? (
          <CopyForm
            year={year}
            classroom={classroom}
            day={open.day}
            hours={stored}
            onSave={(days) => onChange(setHours(classroom, days, stored))}
            onCancel={() => onOpen()}
          />
        ) : open ? (
          <DayEditor
            day={open.day}
            stored={stored}
            onSave={(hours) => onChange(setHours(classroom, [open.day], hours))}
            onCancel={() => onOpen()}
          />
        ) : (
          <>
            <p>
              <strong>
                {missing.length ? 'Total provisoire' : 'Total de la semaine'} · {duration(minutes)}
              </strong>{' '}
              hors pauses
              {missing.length > 0 && (
                <>
                  <br />
                  Horaires à renseigner · {list(missing)}
                </>
              )}
            </p>
            <p>Une modification s’applique aux prochaines périodes. Les périodes et les grilles déjà enregistrées ne changent pas.</p>
            <ul aria-label={'Jours travaillés de ' + classroom.name}>
              {workdays(year).map((day) => {
                const hours = classroom.hours?.[day]
                return (
                  <li key={day}>
                    <strong>{capital(labels[day])}</strong> · {hours ? <Summary hours={hours} /> : 'à renseigner'}
                    <Button
                      variant={day === missing[0] ? 'filled' : 'outline'}
                      data-open={'edit-' + day}
                      onClick={() => onOpen({ day, copy: false })}
                    >
                      {hours ? 'Modifier' : 'Renseigner'} les horaires du {labels[day]}
                    </Button>
                    {hours && targets(year, day).length > 0 && (
                      <Button variant="subtle" data-open={'copy-' + day} onClick={() => onOpen({ day, copy: true })}>
                        Recopier les horaires du {labels[day]}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </fieldset>
    </section>
  )
}
