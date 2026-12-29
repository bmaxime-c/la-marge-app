import { VisuallyHidden } from '@mantine/core'
import { useState, type ReactNode } from 'react'
import { Icon, IconButton, type IconName } from '../Icon'
import {
  daysOf, longDate, lookOf, mediumDate, monthName, monthsOf, plainDate, publicHoliday, resumption, status, weekday,
  type Look,
} from './calendar'
import type { Holiday, Year } from './model'

const week = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
// Chaque état a son symbole. La couleur ne fait que l’appuyer.
const marks: Partial<Record<Look, ReactNode>> = {
  school: <Dot />,
  morning: <Dot half />,
  holiday: <Icon name="sun" size={14} />,
  public: <Icon name="star" size={14} />,
  closed: <Icon name="close" size={14} />,
  open: <Icon name="check" size={14} />,
}
const legend: [Look, string][] = [
  ['school', 'École'], ['morning', 'Matin'], ['holiday', 'Vacances'], ['public', 'Férié'],
  ['closed', 'Fermé par toi'], ['open', 'Ouvert par toi'],
]
function Dot({ half }: { half?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      {half && <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="2" />}
      {half ? <path d="M12 6A6 6 0 0 0 12 18Z" fill="currentColor" /> : <circle cx="12" cy="12" r="6" fill="currentColor" />}
    </svg>
  )
}

const seasons: [RegExp, IconName][] = [
  [/toussaint|automne/i, 'leaf'], [/no[ëe]l/i, 'tree'], [/hiver/i, 'snow'], [/printemps|p[âa]ques/i, 'tulip'],
]
export function HolidayCard({ year, holiday: h, children }: { year: Year; holiday: Holiday; children?: ReactNode }) {
  const back = resumption(year, h)
  return (
    <div className="card">
      <span className="tile holiday">
        <Icon name={seasons.find(([name]) => name.test(h.name))?.[1] ?? 'sun'} />
      </span>
      <div className="card-text">
        <strong>{h.name}</strong>
        <span>{h.start === h.end ? 'Le ' + plainDate(h.start) : 'Du ' + mediumDate(h.start) + ' au ' + mediumDate(h.end)}</span>
        {back && <span>Reprise le {longDate(back)}</span>}
      </div>
      {children}
    </div>
  )
}

export function ChangedDays({ year, onRestore }: { year: Year; onRestore?: (day: string) => void }) {
  if (!year.exceptions?.length) return null
  return (
    <>
      <h4>Jours changés</h4>
      <ul className="cards">
        {year.exceptions.map((e) => (
          <li key={e.date} className="card">
            <span className="tile" data-look={e.open ? 'open' : 'closed'}>
              <Icon name={e.open ? 'check' : 'close'} />
            </span>
            <div className="card-text">
              <strong>{longDate(e.date)}</strong>
              <span>{e.open ? 'ouvert' : 'fermé'}</span>
            </div>
            {onRestore && (
              <IconButton icon="undo" label={'Rétablir le ' + longDate(e.date)} hint="Rétablir" onClick={() => onRestore(e.date)} />
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

export function MonthCalendar({ year, month, onMonth, onToggle }: {
  year: Year
  month: string
  onMonth: (month: string) => void
  // Sans cette commande, le calendrier se consulte seulement.
  onToggle?: (day: string) => void
}) {
  const months = monthsOf(year)
  const at = months.indexOf(month)
  const days = daysOf(month)
  const cells = [...Array<undefined>(weekday(days[0]!)).fill(undefined), ...days]
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) =>
    Array.from({ length: 7 }, (_, n) => cells[i * 7 + n]),
  )
  const publics = days.filter((day) => lookOf(year, day) === 'public')
  const turn = (label: string, icon: IconName, to?: string) => (
    <IconButton icon={icon} label={label} disabled={!to} onClick={() => to && onMonth(to)} />
  )
  function cell(day: string) {
    const look = lookOf(year, day)
    const { kind, reason } = status(year, day)
    const face = (
      <>
        <span aria-hidden="true">{Number(day.slice(8))}</span>
        <span className="mark" aria-hidden="true">
          {marks[look]}
        </span>
      </>
    )
    const act = look === 'open' || look === 'closed' ? 'Rétablir' : kind === 'off' ? 'Ouvrir' : 'Fermer'
    return onToggle && look !== 'outside' ? (
      <button type="button" onClick={() => onToggle(day)}>
        <VisuallyHidden>{act + ' le ' + longDate(day) + ', ' + reason}</VisuallyHidden>
        {face}
      </button>
    ) : (
      <div>
        <VisuallyHidden>{longDate(day) + ', ' + reason}</VisuallyHidden>
        {face}
      </div>
    )
  }
  return (
    <div className="calendar">
      <div className="month-bar">
        {turn('Mois précédent', 'left', months[at - 1])}
        <strong aria-live="polite">{monthName(month + '-01')}</strong>
        {turn('Mois suivant', 'right', months[at + 1])}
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
              {row.map((day, n) =>
                day ? (
                  <td key={n} data-day={day} data-look={lookOf(year, day)}>
                    {cell(day)}
                  </td>
                ) : (
                  <td key={n} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="legend" aria-label="Légende">
        {legend.map(([look, label]) => (
          <li key={look}>
            <span data-look={look}>{marks[look]}</span>
            {label}
          </li>
        ))}
      </ul>
      {publics.length > 0 && (
        <ul className="publics" aria-label="Jours fériés du mois">
          {publics.map((day) => (
            <li key={day}>
              <Icon name="star" size={16} />
              <span>{longDate(day) + ' · ' + publicHoliday(day)}</span>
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
            <ul className="cards">
              {year.holidays.map((h, i) => (
                <li key={i}>
                  <HolidayCard year={year} holiday={h} />
                </li>
              ))}
            </ul>
          ) : (
            <p>Aucunes vacances enregistrées.</p>
          )}
          <ChangedDays year={year} />
        </section>
        <section aria-label="Calendrier du mois">
          <MonthCalendar year={year} month={month} onMonth={show} />
        </section>
      </div>
    </>
  )
}
