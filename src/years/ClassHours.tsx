import { Button, TextInput, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { duration } from '../ui/duration'
import { Icon, IconButton } from '../ui/Icon'
import { Note } from '../ui/Note'
import {
  available, capital, dayError, dayHours, join, labels, list, range, setDay, setWeek, toggleWorkday, volume, weekdays,
  weekMinutes, workdays, type Problem,
} from './hours'
import type { Classroom, DayHours, Slot, Weekday, Year } from './model'

// Horaires ouverts en saisie : ceux de la semaine ou d’un seul jour.
export type HoursForm = 'week' | Weekday
const named = (form: HoursForm) => (form === 'week' ? 'semaine' : labels[form])
const of = (form: HoursForm) => (form === 'week' ? 'de la semaine' : 'du ' + labels[form])
const empty: Slot = { start: '', end: '' }

const summary = ({ recesses, lunch, ...day }: DayHours) => [
  capital(range(day)) + ' · ' + duration(available({ recesses, lunch, ...day })) + ' disponibles',
  recesses.length ? (recesses.length > 1 ? 'Récréations ' : 'Récréation ') + join(recesses.map(range)) : 'Sans récréation',
  lunch ? 'Pause méridienne ' + range(lunch) : 'Sans pause méridienne',
]

function Times({ what, field, value, error, onChange }: {
  what: string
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
        label={'Début de ' + what}
        data-focus={field}
        value={value.start}
        error={error?.field === field && error.text}
        onChange={(e) => onChange({ ...value, start: e.target.value })}
      />
      <TextInput
        required
        type="time"
        label={'Fin de ' + what}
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

function HoursEditor({ form: open, stored, kept, onSave, onCancel }: {
  form: HoursForm
  stored?: DayHours
  // Jours personnalisés, que la saisie de la semaine ne change pas.
  kept: Weekday[]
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
  const ready = !dayError(named(open), draft)
  return (
    <form
      ref={form}
      noValidate
      className="classes card-form"
      aria-labelledby="hours-form"
      onSubmit={(e) => {
        e.preventDefault()
        const problem = dayError(named(open), draft)
        target.current = problem?.field
        report(problem)
        if (!problem) onSave(draft)
      }}
    >
      <strong id="hours-form">Horaires {of(open)}</strong>
      {open === 'week' && kept.length > 0 && (
        <Note>
          {capital((kept.length > 1 ? 'les jours suivants gardent leurs' : 'le ' + list(kept) + ' garde ses') +
            ' horaires personnalisés' + (kept.length > 1 ? ' : ' + list(kept) : '')) + '.'}
        </Note>
      )}
      <Times what="la journée" field="day" value={draft} error={error} onChange={change} />
      {recesses.map((recess, i) => (
        <div key={i} role="group" aria-label={'Récréation ' + (i + 1)}>
          <Times
            what={'la récréation ' + (i + 1)}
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
        <Times what="la pause méridienne" field="lunch" value={lunch} error={error} onChange={(value) => change({ lunch: value })} />
      )}
      <Note role="status" good={ready} icon={ready ? 'check' : 'bulb'}>
        {ready
          ? duration(available(draft)) + ' disponibles hors pauses'
          : 'Le temps disponible s’affiche une fois les heures complètes et cohérentes.'}
      </Note>
      <FormActions submit={'Enregistrer les horaires ' + of(open)} onCancel={onCancel} />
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
  // Commande à retrouver après une saisie ou un enregistrement.
  const origin = useRef<string>(undefined)
  const [refused, refuse] = useState(false)
  useEffect(() => heading.current?.focus(), [])
  useEffect(() => {
    if (form) origin.current = 'edit-' + form
    else if (origin.current && !busy) {
      section.current?.querySelector<HTMLElement>('[data-focus="' + origin.current + '"]')?.focus()
      origin.current = undefined
    }
  }, [form, busy])

  const week = classroom.hours?.week
  const custom = classroom.hours?.custom ?? {}
  const days = workdays(classroom)
  const total = volume(year, classroom)
  function toggle(day: Weekday) {
    const last = days.length === 1 && days[0] === day
    refuse(last)
    if (last) return
    origin.current = 'day-' + day
    onChange(toggleWorkday(classroom, day))
  }
  function reset(day: Weekday) {
    const question = 'Remplacer les horaires du ' + labels[day] + ', ' + range(custom[day]!) + ', par ceux de la semaine, ' + range(week!) + ' ?'
    if (!confirm(question)) return
    origin.current = 'edit-' + day
    onChange(setDay(classroom, day))
  }
  const editor = (stored?: DayHours) =>
    form && (
      <HoursEditor
        form={form}
        stored={stored}
        kept={weekdays.filter((day) => days.includes(day) && custom[day])}
        onSave={(hours) => onChange(form === 'week' ? setWeek(classroom, hours) : setDay(classroom, form, hours))}
        onCancel={() => onOpen()}
      />
    )
  const pencil = (target: HoursForm) => (
    <IconButton
      icon="pencil"
      hint="Modifier"
      label={'Modifier les horaires ' + of(target)}
      data-focus={'edit-' + target}
      onClick={() => onOpen(target)}
    />
  )
  function dayDetails(day: Weekday): ReactNode[] {
    if (!days.includes(day)) return ['Non travaillé']
    if (custom[day]) return ['Personnalisé', ...summary(custom[day])]
    return [week ? 'Horaires de la semaine · ' + duration(available(week)) : 'Horaires à renseigner']
  }
  function dayActions(day: Weekday) {
    if (form || !week || !days.includes(day)) return null
    if (!custom[day])
      return (
        <Button variant="subtle" data-focus={'edit-' + day} onClick={() => onOpen(day)}>
          Personnaliser
          <VisuallyHidden> les horaires du {labels[day]}</VisuallyHidden>
        </Button>
      )
    return (
      <div className="card-actions">
        {pencil(day)}
        <Button variant="subtle" leftSection={<Icon name="undo" />} onClick={() => reset(day)}>
          Reprendre les horaires de la semaine
          <VisuallyHidden> le {labels[day]}</VisuallyHidden>
        </Button>
      </div>
    )
  }
  return (
    <section ref={section} aria-label={'Horaires de ' + classroom.name}>
      <h4 ref={heading} tabIndex={-1}>
        Horaires · {classroom.name}
      </h4>
      <fieldset className="classes" disabled={busy}>
        {week && (
          <p>
            <strong>{duration(weekMinutes(classroom))} par semaine</strong>, hors pauses
            <br />
            <strong>{duration(total.minutes)} dans l’année</strong>, sur {total.days} jours. Vacances et jours fériés
            déduits.
          </p>
        )}
        <Note>
          {week
            ? 'Ces horaires serviront aux prochaines périodes. Les périodes et les grilles déjà enregistrées ne changent pas.'
            : 'Règle une seule fois les horaires de la semaine. Tu pourras ensuite personnaliser un jour, comme un mercredi qui finit à midi.'}
        </Note>
        {form === 'week' ? editor(week) : (
          <Card icon="clock" title="Horaires de la semaine" details={week ? summary(week) : ['À renseigner']}>
            {!form && (week ? pencil('week') : (
              <Button data-focus="edit-week" onClick={() => onOpen('week')}>
                Renseigner
                <VisuallyHidden> les horaires de la semaine</VisuallyHidden>
              </Button>
            ))}
          </Card>
        )}
        <h5>Jours travaillés</h5>
        {refused && <p role="alert">Garde au moins un jour travaillé.</p>}
        <ul className="cards" aria-label={'Jours travaillés de ' + classroom.name}>
          {weekdays.map((day) => (
            <li key={day}>
              {form === day ? editor(dayHours(classroom, day)) : (
                <Card
                  icon={days.includes(day) ? 'clock' : 'minus'}
                  title={
                    <label className="keep">
                      <input
                        type="checkbox"
                        data-focus={'day-' + day}
                        disabled={Boolean(form)}
                        checked={days.includes(day)}
                        onChange={() => toggle(day)}
                      />
                      {capital(labels[day])}
                    </label>
                  }
                  details={dayDetails(day)}
                >
                  {dayActions(day)}
                </Card>
              )}
            </li>
          ))}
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
