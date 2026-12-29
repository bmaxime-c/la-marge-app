import { VisuallyHidden } from '@mantine/core'
import { useEffect, useState, type PointerEvent, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { Icon, IconButton, type IconName } from '../ui/Icon'
import {
  canSelect, daysOf, longDate, mediumDate, monthName, monthsOf, nationalHolidays, plainDate, resumption, status, weekday,
  type Look,
} from './calendar'
import type { Holiday, PublicHoliday, Year } from './model'

const week = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
// Chaque jour non travaillé a son symbole. La couleur ne fait que l’appuyer.
const marks: Partial<Record<Look, ReactNode>> = {
  holiday: <Icon name="sun" size={14} />,
  public: <Icon name="star" size={14} />,
  sunday: <Icon name="minus" size={14} />,
}
const legend: [Look, string][] = [['holiday', 'Vacances'], ['public', 'Jour férié'], ['sunday', 'Dimanche']]

const seasons: [RegExp, IconName][] = [
  [/toussaint|automne/i, 'leaf'], [/no[ëe]l/i, 'tree'], [/hiver/i, 'snow'], [/printemps|p[âa]ques/i, 'tulip'],
]
export function HolidayCard({ year, holiday: h, children }: { year: Year; holiday: Holiday; children?: ReactNode }) {
  const back = resumption(year, h)
  return (
    <Card
      icon={seasons.find(([name]) => name.test(h.name))?.[1] ?? 'sun'}
      tone="holiday"
      title={h.name}
      details={[
        h.start === h.end ? 'Le ' + plainDate(h.start) : 'Du ' + mediumDate(h.start) + ' au ' + mediumDate(h.end),
        back && 'Reprise le ' + longDate(back),
      ]}
    >
      {children}
    </Card>
  )
}

export const publicsOf = (year: Year) => year.publicHolidays ?? nationalHolidays(year)
export const PublicCard = ({ holiday: h, children }: { holiday: PublicHoliday; children?: ReactNode }) => (
  <Card icon="star" tone="public" title={h.name} details={[longDate(h.date)]}>
    {children}
  </Card>
)

type Range = { from: string; to: string }
const ordered = ({ from, to }: Range): [string, string] => (from < to ? [from, to] : [to, from])

export function MonthCalendar({ year, month, onMonth, onDay, onRange }: {
  year: Year
  month: string
  onMonth: (month: string) => void
  // Sans ces commandes, le calendrier se consulte seulement.
  onDay?: (day: string) => void
  onRange?: (start: string, end: string) => void
}) {
  const months = monthsOf(year)
  const at = months.indexOf(month)
  const days = daysOf(month)
  const cells = [...Array<undefined>(weekday(days[0]!)).fill(undefined), ...days]
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) =>
    Array.from({ length: 7 }, (_, n) => cells[i * 7 + n]),
  )
  const [range, drag] = useState<Range>()
  const [start, end] = range ? ordered(range) : []
  const valid = start && end && start !== end && canSelect(year, start, end)
  // Relâcher hors du calendrier abandonne le glissement.
  useEffect(() => {
    if (!range) return
    const stop = () => drag(undefined)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [range])
  // Au toucher, le doigt fait défiler la page. « Ajouter des vacances » remplace alors le glissement.
  const press = (e: PointerEvent, day: string) => {
    if (onRange && e.pointerType !== 'touch' && e.button === 0) drag({ from: day, to: day })
  }
  const turn = (label: string, icon: IconName, to?: string) => (
    <IconButton icon={icon} label={label} disabled={!to} onClick={() => to && onMonth(to)} />
  )
  function cell(day: string) {
    const { look, reason } = status(year, day)
    const face = (
      <>
        <span aria-hidden="true">{Number(day.slice(8))}</span>
        <span className="mark" aria-hidden="true">
          {marks[look]}
        </span>
      </>
    )
    return onDay && look === 'work' ? (
      <button type="button" data-focus={'day-' + day} onClick={() => onDay(day)}>
        <VisuallyHidden>{'Ajouter un jour férié le ' + longDate(day)}</VisuallyHidden>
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
          <VisuallyHidden>Jours non travaillés, {monthName(month + '-01')}</VisuallyHidden>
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
                  <td
                    key={n}
                    data-day={day}
                    data-look={status(year, day).look}
                    data-selected={(valid && start <= day && day <= end) || undefined}
                    onPointerDown={(e) => press(e, day)}
                    onPointerEnter={() => range && drag({ ...range, to: day })}
                    onPointerUp={() => valid && onRange?.(start, end)}
                  >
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
    </div>
  )
}

export function firstMonth(year: Year, today = new Date().toLocaleDateString('sv-SE')) {
  const months = monthsOf(year)
  return months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0]!
}

// Consultation après création. Rien ne s’y modifie.
export function DaysOff({ year }: { year: Year }) {
  const [month, show] = useState(() => firstMonth(year))
  return (
    <>
      <p>Ces jours valent pour toutes les classes de l’année.</p>
      <div className="columns">
        <div>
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
          </section>
          <section aria-label="Jours fériés">
            <h4>Jours fériés</h4>
            <ul className="cards">
              {publicsOf(year).map((h) => (
                <li key={h.date}>
                  <PublicCard holiday={h} />
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section aria-label="Calendrier du mois">
          <MonthCalendar year={year} month={month} onMonth={show} />
        </section>
      </div>
    </>
  )
}
