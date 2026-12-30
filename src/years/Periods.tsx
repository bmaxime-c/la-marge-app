import { Button, TextInput, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { Card } from '../ui/Card'
import { duration } from '../ui/duration'
import { FormActions } from '../ui/FormActions'
import { Icon, IconButton } from '../ui/Icon'
import { Note } from '../ui/Note'
import { plainDate } from './calendar'
import type { Classroom, ClassPeriod, Year } from './model'
import {
  periodError, periodsOf, propose, putPeriod, removePeriod, shown, uncovered, volumeOf, type PeriodProblem,
} from './periods'

const span = ({ start, end }: { start: string; end: string }) => 'du ' + plainDate(start) + ' au ' + plainDate(end)
const days = (count: number) => count + (count > 1 ? ' jours' : ' jour')

function PeriodForm({ year, classroom, draft, onDraft, onSave }: {
  year: Year
  classroom: Classroom
  draft: ClassPeriod
  onDraft: (period?: ClassPeriod) => void
  onSave: (period: ClassPeriod) => void
}) {
  const [error, report] = useState<PeriodProblem>()
  const form = useRef<HTMLFormElement>(null)
  const stored = periodsOf(classroom).find((p) => p.id === draft.id)
  const focus = (field: PeriodProblem['field']) => form.current?.querySelector<HTMLElement>('[name="' + field + '"]')?.focus()
  useEffect(() => focus('name'), [])
  const field = (name: PeriodProblem['field']) => ({
    name,
    required: true,
    value: draft[name],
    error: error?.field === name && error.text,
    onChange: (e: { target: { value: string } }) => {
      report(undefined)
      onDraft({ ...draft, [name]: e.target.value })
    },
  })
  return (
    <form
      ref={form}
      noValidate
      className="classes card-form"
      aria-labelledby="period-form"
      onSubmit={(e) => {
        e.preventDefault()
        const problem = periodError(year, classroom, draft)
        report(problem)
        if (problem) focus(problem.field)
        else onSave(draft)
      }}
    >
      <strong id="period-form">{stored ? 'Modifier ' + stored.name : 'Nouvelle période'}</strong>
      <TextInput label="Nom de la période" description="N’indique aucun nom de personne." {...field('name')} />
      <div className="pair">
        <TextInput type="date" label="Premier jour" min={year.start} max={year.end} {...field('start')} />
        <TextInput type="date" label="Dernier jour" min={year.start} max={year.end} {...field('end')} />
      </div>
      <FormActions submit={stored ? 'Enregistrer la période' : 'Créer la période'} onCancel={() => onDraft()} />
    </form>
  )
}

type Props = {
  year?: Year
  classroom?: Classroom
  // Saisie en cours, conservée par le parent quand on change d’écran.
  draft?: ClassPeriod
  today: string
  busy: boolean
  onDraft: (period?: ClassPeriod) => void
  // `saved` indique que la saisie en cours est enregistrée avec ce changement.
  onChange: (classroom: Classroom, saved?: boolean) => void
  onHours: (classroom: Classroom) => void
}

export function Periods({ year, classroom, draft, today, busy, onDraft, onChange, onHours }: Props) {
  // Période choisie pour chaque classe, jusqu’au rechargement de la page.
  const [chosen, choose] = useState<Record<string, number>>({})
  const [announced, announce] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const opened = useRef(false)
  const periods = classroom ? periodsOf(classroom) : []
  const key = year?.id + ':' + classroom?.id
  const selected = periods.find((p) => p.id === chosen[key]) ?? shown(periods, today)
  const editing = Boolean(draft)
  const signature = JSON.stringify([key, periods.map((p) => p.id), selected?.id, editing])
  // La commande activée disparaît après chaque action. Ramener le focus au titre.
  useEffect(() => {
    if (opened.current && !editing) heading.current?.focus()
    opened.current = true
  }, [signature])

  if (!year || !classroom)
    return (
      <p>
        {year ? 'Choisis ou crée une classe' : 'Choisis ou crée une année'} dans{' '}
        <a href="#annee-et-classes">Année et classes</a> pour préparer ses périodes.
      </p>
    )

  const hasHours = Boolean(classroom.hours?.week)
  const proposal = propose(year, classroom)
  const gaps = periods.length ? uncovered(year, classroom) : []
  function select(period: ClassPeriod) {
    choose({ ...chosen, [key]: period.id })
    announce(period.name + ' affichée.')
  }
  function save(period: ClassPeriod) {
    choose({ ...chosen, [key]: period.id })
    onChange(putPeriod(classroom!, period), true)
  }
  function remove(period: ClassPeriod) {
    if (!confirm('Supprimer définitivement la période « ' + period.name + ' » de ' + classroom!.name + ', ' + span(period) + ' ?'))
      return
    onChange(removePeriod(classroom!, period.id))
  }
  return (
    <section aria-label={'Périodes de ' + classroom.name}>
      <h4 ref={heading} tabIndex={-1}>
        Périodes · {classroom.name}
      </h4>
      <fieldset className="classes" disabled={busy}>
        {draft && <PeriodForm key={key} year={year} classroom={classroom} draft={draft} onDraft={onDraft} onSave={save} />}
        {periods.length > 0 && (
          <ul className="cards">
            {periods.map((period) => {
              const total = volumeOf(year, classroom, period)
              const active = period.id === selected?.id
              return (
                <li key={period.id}>
                  <Card
                    icon="day"
                    title={period.name}
                    active={active}
                    details={[
                      active && (
                        <>
                          <Icon name="check" size={16} /> Période affichée
                        </>
                      ),
                      'Du ' + span(period).slice(3),
                      'Brouillon · ' + days(total.days) + ' · ' + duration(total.minutes),
                    ]}
                  >
                    {!draft && !active && (
                      <Button variant="outline" onClick={() => select(period)}>
                        Choisir<VisuallyHidden> {period.name}</VisuallyHidden>
                      </Button>
                    )}
                    {!draft && (
                      <div className="card-actions">
                        <IconButton icon="pencil" hint="Modifier" label={'Modifier ' + period.name} onClick={() => onDraft(period)} />
                        <Button variant="subtle" leftSection={<Icon name="trash" />} onClick={() => remove(period)}>
                          Supprimer<VisuallyHidden> {period.name}</VisuallyHidden>
                        </Button>
                      </div>
                    )}
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
        {gaps.length > 0 && (
          <>
            <h5>Jours de classe sans période</h5>
            <ul>
              {gaps.map((gap) => (
                <li key={gap.start}>
                  {span(gap)} · {days(gap.days)}
                </li>
              ))}
            </ul>
          </>
        )}
        {!hasHours && (
          <Note>Règle d’abord les horaires de {classroom.name} : une période les suit.</Note>
        )}
        {hasHours && !proposal && (
          <Note>Tous les jours de classe ont une période. Raccourcis une période pour en créer une autre.</Note>
        )}
        {!draft && (
          <div className="actions">
            {!hasHours && (
              <Button leftSection={<Icon name="clock" />} onClick={() => onHours(classroom)}>
                Régler les horaires
              </Button>
            )}
            <Button
              variant={hasHours ? 'filled' : 'outline'}
              leftSection={<Icon name="plus" />}
              disabled={!hasHours || !proposal}
              onClick={() => onDraft(proposal)}
            >
              {periods.length ? 'Créer une période' : 'Créer la première période'}
            </Button>
          </div>
        )}
      </fieldset>
      <VisuallyHidden role="status">{announced}</VisuallyHidden>
    </section>
  )
}
