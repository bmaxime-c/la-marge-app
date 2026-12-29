import { Button, TextInput, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { duration } from '../ui/duration'
import { Icon, IconButton } from '../ui/Icon'
import { Note } from '../ui/Note'
import {
  available, capital, dayError, join, labels, list, range, setHours, targets, weekHours, workdays, type Problem,
} from './hours'
import type { Classroom, DayHours, Slot, Weekday, Year } from './model'

export type HoursForm = { day: Weekday; copy: boolean }
const empty: Slot = { start: '', end: '' }

const summary = ({ recesses, lunch, ...day }: DayHours) => [
  capital(range(day)) + ' · ' + duration(available({ recesses, lunch, ...day })) + ' disponibles',
  recesses.length ? (recesses.length > 1 ? 'Récréations ' : 'Récréation ') + join(recesses.map(range)) : 'Sans récréation',
  lunch ? 'Pause méridienne ' + range(lunch) : 'Sans pause méridienne',
]

function Times({ of, field, value, error, onChange }: {
  of: string
  field: Problem['field']
  value: Slot
  error?: Problem
  onChange: (value: Slot) => void
}) {
  return (
    <div className="pair">
      <TextInput
        required
        type="time"
        label={'Début de ' + of}
        data-focus={field}
        value={value.start}
        error={error?.field === field && error.text}
        onChange={(e) => onChange({ ...value, start: e.target.value })}
      />
      <TextInput
        required
        type="time"
        label={'Fin de ' + of}
        value={value.end}
        onChange={(e) => onChange({ ...value, end: e.target.value })}
      />
    </div>
  )
}

function FormActions({ submit, onCancel }: { submit: string; onCancel: () => void }) {
  return (
    <div className="actions">
      <Button type="submit" leftSection={<Icon name="check" />}>
        {submit}
      </Button>
      <Button type="button" variant="subtle" onClick={onCancel}>
        Annuler
      </Button>
    </div>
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
    form.current?.querySelector<HTMLElement>('[data-focus="' + target.current + '"]')?.focus()
    target.current = undefined
  }, [draft, error])
  function change(value: Partial<DayHours>, focus?: Problem['field'] | 'add') {
    target.current = focus
    report(undefined)
    set({ ...draft, ...value })
  }
  const { recesses, lunch } = draft
  const ready = !dayError(day, draft)
  return (
    <form
      ref={form}
      noValidate
      className="classes card-form"
      aria-labelledby="hours-form"
      onSubmit={(e) => {
        e.preventDefault()
        const problem = dayError(day, draft)
        target.current = problem?.field
        report(problem)
        if (!problem) onSave(draft)
      }}
    >
      <strong id="hours-form">Horaires du {labels[day]}</strong>
      <Times of="la journée" field="day" value={draft} error={error} onChange={change} />
      {recesses.map((recess, i) => (
        <div key={i} role="group" aria-label={'Récréation ' + (i + 1)}>
          <Times
            of={'la récréation ' + (i + 1)}
            field={i}
            value={recess}
            error={error}
            onChange={(value) => change({ recesses: recesses.map((r, n) => (n === i ? value : r)) })}
          />
          <div className="actions">
            <Button
              type="button"
              variant="subtle"
              leftSection={<Icon name="trash" />}
              onClick={() => change({ recesses: recesses.filter((_, n) => n !== i) }, 'add')}
            >
              Retirer la récréation {i + 1}
            </Button>
          </div>
        </div>
      ))}
      <div className="actions">
        <Button
          type="button"
          variant="outline"
          leftSection={<Icon name="plus" />}
          data-focus="add"
          onClick={() => change({ recesses: [...recesses, empty] }, recesses.length)}
        >
          Ajouter une récréation
        </Button>
      </div>
      <label className="keep">
        <input
          type="checkbox"
          checked={Boolean(lunch)}
          onChange={(e) => change({ lunch: e.target.checked ? (stored?.lunch ?? empty) : undefined })}
        />
        Pause méridienne
      </label>
      {lunch && (
        <Times of="la pause méridienne" field="lunch" value={lunch} error={error} onChange={(value) => change({ lunch: value })} />
      )}
      <Note role="status" good={ready} icon={ready ? 'check' : 'bulb'}>
        {ready
          ? duration(available(draft)) + ' disponibles hors pauses'
          : 'Le temps disponible s’affiche une fois les heures complètes et cohérentes.'}
      </Note>
      <FormActions submit={'Enregistrer les horaires du ' + labels[day]} onCancel={onCancel} />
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
      className="classes card-form"
      aria-labelledby="hours-form"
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
      <strong id="hours-form">Recopier les horaires du {labels[day]}</strong>
      <p>{summary(hours).join('. ')}.</p>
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
      {error && <p role="alert">Choisis au moins un jour.</p>}
      <FormActions submit="Recopier sur les jours choisis" onCancel={onCancel} />
    </form>
  )
}

export function ClassHours({ year, classroom, form, busy, onOpen, onChange, onBack }: {
  year: Year
  classroom: Classroom
  form?: HoursForm
  busy: boolean
  onOpen: (form?: HoursForm) => void
  onChange: (c: Classroom) => void
  onBack: () => void
}) {
  const section = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const origin = useRef<HoursForm>(undefined)
  useEffect(() => heading.current?.focus(), [])
  // La saisie remplace la carte du jour. Rendre ensuite le focus à la commande qui l’a ouverte.
  useEffect(() => {
    if (form) origin.current = form
    else if (origin.current && !busy) {
      const { copy, day } = origin.current
      section.current?.querySelector<HTMLElement>('[data-focus="' + (copy ? 'copy-' : 'edit-') + day + '"]')?.focus()
      origin.current = undefined
    }
  }, [form, busy])

  const { minutes, missing } = weekHours(year, classroom)
  const days = workdays(year)
  function actions(day: Weekday, stored?: DayHours): ReactNode {
    if (form) return null
    if (!stored)
      return (
        <Button
          variant={day === missing[0] ? 'filled' : 'outline'}
          data-focus={'edit-' + day}
          onClick={() => onOpen({ day, copy: false })}
        >
          Renseigner
          <VisuallyHidden> les horaires du {labels[day]}</VisuallyHidden>
        </Button>
      )
    return (
      <div className="card-actions">
        <IconButton
          icon="pencil"
          hint="Modifier"
          label={'Modifier les horaires du ' + labels[day]}
          data-focus={'edit-' + day}
          onClick={() => onOpen({ day, copy: false })}
        />
        {targets(year, day).length > 0 && (
          <Button
            variant="subtle"
            leftSection={<Icon name="copy" />}
            data-focus={'copy-' + day}
            onClick={() => onOpen({ day, copy: true })}
          >
            Recopier
            <VisuallyHidden> les horaires du {labels[day]}</VisuallyHidden>
          </Button>
        )}
      </div>
    )
  }
  return (
    <section ref={section} aria-label={'Horaires de ' + classroom.name}>
      <h4 ref={heading} tabIndex={-1}>
        Horaires · {classroom.name}
      </h4>
      <fieldset className="classes" disabled={busy}>
        <p>
          <strong>
            {missing.length ? 'Total provisoire' : 'Total de la semaine'} · {duration(minutes)}
          </strong>{' '}
          hors pauses
          {missing.length > 0 && (
            <>
              <br />
              Reste à renseigner : {list(missing)}
            </>
          )}
        </p>
        <Note>
          {missing.length === days.length
            ? 'Commence par le lundi. Tu pourras ensuite le recopier sur les autres journées complètes.'
            : 'Ces horaires serviront aux prochaines périodes. Les périodes et les grilles déjà enregistrées ne changent pas.'}
        </Note>
        <ul className="cards" aria-label={'Jours travaillés de ' + classroom.name}>
          {days.map((day) => {
            const stored = classroom.hours?.[day]
            return (
              <li key={day}>
                {form?.day !== day ? (
                  <Card icon="clock" title={capital(labels[day])} details={stored ? summary(stored) : ['À renseigner']}>
                    {actions(day, stored)}
                  </Card>
                ) : form.copy && stored ? (
                  <CopyForm
                    year={year}
                    classroom={classroom}
                    day={day}
                    hours={stored}
                    onSave={(chosen) => onChange(setHours(classroom, chosen, stored))}
                    onCancel={() => onOpen()}
                  />
                ) : (
                  <DayEditor
                    day={day}
                    stored={stored}
                    onSave={(hours) => onChange(setHours(classroom, [day], hours))}
                    onCancel={() => onOpen()}
                  />
                )}
              </li>
            )
          })}
        </ul>
        {!form && (
          <div className="actions">
            <Button variant="subtle" leftSection={<Icon name="left" />} onClick={onBack}>
              Retour aux classes
            </Button>
          </div>
        )}
      </fieldset>
    </section>
  )
}
