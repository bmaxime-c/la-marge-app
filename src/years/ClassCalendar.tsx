import '@mantine/core/styles/VisuallyHidden.css'
import { Button, TextInput, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { daysOf, longDate, monthName, monthsOf, resumption, setException, short, status, weekday } from './calendar'
import type { Classroom, Year } from './model'

const week = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const kinds = {
  day: { mark: 'C', label: 'Classe' },
  morning: { mark: 'M', label: 'Matin seulement' },
  off: { mark: '–', label: 'Sans cours' },
}

export function Holidays({ year }: { year: Year }) {
  const classroom = year.classes.find((c) => c.id === year.activeClass)
  if (!year.holidays?.length)
    return <p>Aucunes vacances enregistrées. Clique sur « Modifier l’année » pour les proposer ou les saisir.</p>
  return (
    <ul aria-label="Vacances scolaires">
      {year.holidays.map((h, i) => {
        const back = resumption(year, classroom, h)
        return (
          <li key={i}>
            {h.name} · du {short(h.start)} au {short(h.end)}
            {back && ', reprise le ' + longDate(back)}
          </li>
        )
      })}
    </ul>
  )
}

export function ClassCalendar({
  year,
  classroom,
  month: initial,
  busy,
  onChange,
}: {
  year: Year
  classroom: Classroom
  month?: string
  busy: boolean
  onChange: (c: Classroom) => void
}) {
  const months = monthsOf(year)
  const [month, show] = useState(() => {
    const wanted = initial ?? new Date().toLocaleDateString('sv-SE').slice(0, 7)
    return months.includes(wanted) ? wanted : months[0]!
  })
  const [date, pick] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const origin = useRef<HTMLElement>(undefined)
  // L’enregistrement désactive la section. Rendre ensuite le focus à la commande, ou au titre si elle a disparu.
  useEffect(() => {
    if (busy || !origin.current) return
    ;(origin.current.isConnected ? origin.current : heading.current)?.focus()
    origin.current = undefined
  }, [busy, classroom])

  const change = (from: HTMLElement, next: Classroom) => {
    origin.current = from
    onChange(next)
  }
  const days = daysOf(month)
  const cells = [...Array<undefined>(weekday(days[0]!)).fill(undefined), ...days]
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) =>
    Array.from({ length: 7 }, (_, n) => cells[i * 7 + n]),
  )
  const exceptions = classroom.exceptions ?? []
  const chosen = date && status(year, classroom, date)
  const outside = date < year.start || date > year.end
  const decided = exceptions.some((e) => e.date === date)
  // Fériés et vacances du mois. Les jours consécutifs de même motif sont regroupés.
  const notable: { reason: string; start: string; end: string }[] = []
  for (const day of days) {
    const { reason } = status(year, classroom, day)
    const last = notable.at(-1)
    if (last?.reason === reason) last.end = day
    else notable.push({ reason, start: day, end: day })
  }
  const usual = [
    'Jour de classe', 'Mercredi matin', 'Mercredi non travaillé', 'Week-end',
    'Ouverture exceptionnelle', 'Fermeture exceptionnelle',
  ]
  const closures = notable.filter(({ reason }) => !usual.includes(reason))

  return (
    <section aria-label={'Calendrier de ' + classroom.name}>
      <h4 ref={heading} tabIndex={-1}>
        Calendrier · {classroom.name}
      </h4>
      <fieldset className="classes" disabled={busy}>
        <label className="keep">
          <input
            type="checkbox"
            checked={Boolean(classroom.wednesday)}
            onChange={(e) => change(e.currentTarget, { ...classroom, wednesday: e.target.checked })}
          />
          Travailler le mercredi matin
        </label>
        <p>Lundi, mardi, jeudi et vendredi sont travaillés. Ces réglages ne changent pas la semaine type.</p>
        <label>
          Mois affiché
          <select value={month} onChange={(e) => show(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthName(m + '-01')}
              </option>
            ))}
          </select>
        </label>
        <table className="month">
          <caption>Jours de classe · {monthName(month + '-01')}</caption>
          <thead>
            <tr>
              {week.map((name) => (
                <th key={name} scope="col">
                  <span aria-hidden="true">{name.slice(0, 3)}</span>
                  <VisuallyHidden>{name}</VisuallyHidden>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((row, i) => (
              <tr key={i}>
                {row.map((day, n) => {
                  if (!day) return <td key={n} />
                  const { kind } = status(year, classroom, day)
                  return (
                    <td key={n} data-kind={kind} data-day={day}>
                      {Number(day.slice(8))}
                      <span aria-hidden="true">{kinds[kind].mark}</span>
                      <VisuallyHidden> {kinds[kind].label}</VisuallyHidden>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          {Object.values(kinds)
            .map(({ mark, label }) => mark + ' ' + label)
            .join(' · ')}
        </p>
        {closures.length > 0 && (
          <ul aria-label="Vacances et jours fériés du mois">
            {closures.map(({ reason, start, end }) => (
              <li key={start}>
                {start === end ? longDate(start) : 'du ' + short(start) + ' au ' + short(end)} · {reason}
              </li>
            ))}
          </ul>
        )}
        <TextInput
          classNames={{ input: 'mantine-focus-always' }}
          type="date"
          label="Fermer ou ouvrir un jour"
          description={'Pour ' + classroom.name + ' seulement, par exemple une fermeture locale ou un rattrapage.'}
          min={year.start}
          max={year.end}
          value={date}
          onChange={(e) => {
            pick(e.target.value)
            if (months.includes(e.target.value.slice(0, 7))) show(e.target.value.slice(0, 7))
          }}
        />
        <p aria-live="polite">
          {chosen &&
            longDate(date) +
              ' · ' +
              chosen.reason +
              (outside
                ? '. Choisis une date entre le ' + short(year.start) + ' et le ' + short(year.end) + '.'
                : decided
                  ? '. Pour revenir au calendrier habituel, utilise « Rétablir » ci-dessous.'
                  : '')}
        </p>
        {chosen && !outside && !decided && (
          <Button
            onClick={(e: MouseEvent<HTMLElement>) =>
              change(e.currentTarget, setException(classroom, date, chosen.kind === 'off'))
            }
          >
            {chosen.kind === 'off' ? 'Ouvrir' : 'Fermer'} le {longDate(date)}
          </Button>
        )}
        {exceptions.length > 0 && (
          <ul aria-label={'Exceptions de ' + classroom.name}>
            {exceptions.map((e) => (
              <li key={e.date}>
                {longDate(e.date)} · {e.open ? 'ouvert' : 'fermé'} par exception
                <Button
                  variant="outline"
                  onClick={(event: MouseEvent<HTMLElement>) =>
                    change(event.currentTarget, setException(classroom, e.date))
                  }
                >
                  Rétablir le {longDate(e.date)}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
    </section>
  )
}
