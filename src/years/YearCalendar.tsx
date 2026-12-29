import '@mantine/core/styles/VisuallyHidden.css'
import { Button, VisuallyHidden } from '@mantine/core'
import { useState } from 'react'
import { daysOf, longDate, monthName, monthsOf, resumption, short, status, weekday } from './calendar'
import type { Holiday, Year } from './model'

const week = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const kinds = {
  day: { mark: 'C', label: 'Classe' },
  morning: { mark: 'M', label: 'Matin seulement' },
  off: { mark: '–', label: 'Sans cours' },
}
// Motifs déjà lisibles dans la grille ou listés ailleurs.
const usual = [
  'Jour de classe', 'Mercredi matin', 'Mercredi non travaillé', 'Week-end',
  'Ouverture exceptionnelle', 'Fermeture exceptionnelle',
]

export function HolidayText({ year, holiday: h }: { year: Year; holiday: Holiday }) {
  const back = resumption(year, h)
  return (
    <>
      <strong>{h.name}</strong>
      <br />
      {h.start === h.end ? 'le ' + short(h.start) : 'du ' + short(h.start) + ' au ' + short(h.end)}
      {back && ', reprise le ' + longDate(back)}
    </>
  )
}

export function MonthCalendar({
  year,
  month,
  onMonth,
  picked,
  onPick,
}: {
  year: Year
  month: string
  onMonth: (month: string) => void
  picked?: string
  // Sans cette commande, le calendrier se consulte seulement.
  onPick?: (day: string) => void
}) {
  const months = monthsOf(year)
  const at = months.indexOf(month)
  const days = daysOf(month)
  const cells = [...Array<undefined>(weekday(days[0]!)).fill(undefined), ...days]
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) =>
    Array.from({ length: 7 }, (_, n) => cells[i * 7 + n]),
  )
  // Fériés et vacances du mois. Les jours consécutifs de même motif sont regroupés.
  const notable: { reason: string; start: string; end: string }[] = []
  for (const day of days) {
    const { reason } = status(year, day)
    const last = notable.at(-1)
    if (last?.reason === reason) last.end = day
    else notable.push({ reason, start: day, end: day })
  }
  const closures = notable.filter(({ reason }) => !usual.includes(reason))
  const step = (name: string, path: string, to?: string) => (
    <Button variant="outline" disabled={!to} onClick={() => to && onMonth(to)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d={path} />
      </svg>
      <VisuallyHidden>{name}</VisuallyHidden>
    </Button>
  )
  return (
    <div className="calendar">
      <div className="month-bar">
        {step('Mois précédent', 'M15 5L8 12L15 19', months[at - 1])}
        <strong aria-live="polite">{monthName(month + '-01')}</strong>
        {step('Mois suivant', 'M9 5L16 12L9 19', months[at + 1])}
      </div>
      <table className="month">
        <caption>
          <VisuallyHidden>Jours d’école, {monthName(month + '-01')}</VisuallyHidden>
        </caption>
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
                const { kind, reason } = status(year, day)
                const mark = <span aria-hidden="true">{kinds[kind].mark}</span>
                return (
                  <td key={n} data-kind={kind} data-day={day}>
                    {onPick ? (
                      <button
                        type="button"
                        aria-pressed={day === picked}
                        onClick={() => onPick(day)}
                      >
                        <VisuallyHidden>{longDate(day) + ', ' + reason}</VisuallyHidden>
                        <span aria-hidden="true">{Number(day.slice(8))}</span>
                        {mark}
                      </button>
                    ) : (
                      <>
                        {Number(day.slice(8))}
                        {mark}
                        <VisuallyHidden> {kinds[kind].label}</VisuallyHidden>
                      </>
                    )}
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
    </div>
  )
}

export function firstMonth(year: Year, today = new Date().toLocaleDateString('sv-SE')) {
  const months = monthsOf(year)
  return months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0]!
}

// Consultation après création. Rien ne s’y modifie.
export function SchoolDays({ year }: { year: Year }) {
  const [month, show] = useState(() => firstMonth(year))
  return (
    <>
      <p>
        {year.wednesday ? 'Quatre jours et le mercredi matin' : 'Quatre jours par semaine'}, pour toutes les classes de
        l’année.
      </p>
      <div className="columns">
        <section aria-label="Vacances">
          <h4>Vacances</h4>
          {year.holidays?.length ? (
            <ul className="holidays">
              {year.holidays.map((h, i) => (
                <li key={i}>
                  <HolidayText year={year} holiday={h} />
                </li>
              ))}
            </ul>
          ) : (
            <p>Aucunes vacances enregistrées.</p>
          )}
          {year.exceptions?.length ? (
            <>
              <h4>Jours changés</h4>
              <ul>
                {year.exceptions.map((e) => (
                  <li key={e.date}>{longDate(e.date) + ' · ' + (e.open ? 'ouvert' : 'fermé')}</li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
        <section aria-label="Calendrier du mois">
          <MonthCalendar year={year} month={month} onMonth={show} />
        </section>
      </div>
    </>
  )
}
