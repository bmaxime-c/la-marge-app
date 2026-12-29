import '@mantine/core/styles/VisuallyHidden.css'
import { Button, TextInput, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ministry } from './ministry'
import {
  daysOf, holidayError, longDate, monthName, monthsOf, proposeHolidays, resumption, setException, short, status, weekday,
} from './calendar'
import type { Holiday, Year } from './model'

const week = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const kinds = {
  day: { mark: 'C', label: 'Classe' },
  morning: { mark: 'M', label: 'Matin seulement' },
  off: { mark: '–', label: 'Sans cours' },
}

export function Holidays({ year }: { year: Year }) {
  if (!year.holidays?.length)
    return <p>Aucunes vacances enregistrées.</p>
  return (
    <ul aria-label="Vacances scolaires">
      {year.holidays.map((h, i) => {
        const back = resumption(year, h)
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

export function YearCalendar({
  year,
  month: initial,
  busy,
  onChange,
  onHolidays,
  onBack,
}: {
  year: Year
  month?: string
  busy: boolean
  onChange: (y: Year) => void
  onHolidays: () => void
  onBack: () => void
}) {
  const months = monthsOf(year)
  const [month, show] = useState(() => {
    const wanted = initial ?? new Date().toLocaleDateString('sv-SE').slice(0, 7)
    return months.includes(wanted) ? wanted : months[0]!
  })
  const [date, pick] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const origin = useRef<HTMLElement>(undefined)
  useEffect(() => heading.current?.focus(), [])
  // L’enregistrement désactive la section. Rendre ensuite le focus à la commande, ou au titre si elle a disparu.
  useEffect(() => {
    if (busy || !origin.current) return
    ;(origin.current.isConnected ? origin.current : heading.current)?.focus()
    origin.current = undefined
  }, [busy, year])

  const change = (from: HTMLElement, next: Year) => {
    origin.current = from
    onChange(next)
  }
  const days = daysOf(month)
  const cells = [...Array<undefined>(weekday(days[0]!)).fill(undefined), ...days]
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) =>
    Array.from({ length: 7 }, (_, n) => cells[i * 7 + n]),
  )
  const exceptions = year.exceptions ?? []
  const chosen = date && status(year, date)
  const outside = date < year.start || date > year.end
  const decided = exceptions.some((e) => e.date === date)
  // Fériés et vacances du mois. Les jours consécutifs de même motif sont regroupés.
  const notable: { reason: string; start: string; end: string }[] = []
  for (const day of days) {
    const { reason } = status(year, day)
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
    <section aria-label="Calendrier de l’année">
      <h3 ref={heading} tabIndex={-1}>
        Calendrier · {year.name}
      </h3>
      <fieldset className="classes" disabled={busy}>
        <p>
          Les jours d’école, communs à toutes les classes de l’année. L’emploi du temps se construit ailleurs et ne
          change pas ici.
        </p>
        <Button variant="subtle" onClick={onBack}>
          Retour à l’année
        </Button>
        <h4>Vacances</h4>
        <Holidays year={year} />
        <Button variant="outline" onClick={onHolidays}>
          Modifier les vacances
        </Button>
        <h4>Jours d’école</h4>
        <label className="keep">
          <input
            type="checkbox"
            checked={Boolean(year.wednesday)}
            onChange={(e) => change(e.currentTarget, { ...year, wednesday: e.target.checked })}
          />
          Travailler le mercredi matin
        </label>
        <p>Lundi, mardi, jeudi et vendredi sont travaillés.</p>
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
                  const { kind } = status(year, day)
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
          description="Par exemple une fermeture locale ou un rattrapage."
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
              change(e.currentTarget, setException(year, date, chosen.kind === 'off'))
            }
          >
            {chosen.kind === 'off' ? 'Ouvrir' : 'Fermer'} le {longDate(date)}
          </Button>
        )}
        {exceptions.length > 0 && (
          <ul aria-label="Jours fermés ou ouverts par exception">
            {exceptions.map((e) => (
              <li key={e.date}>
                {longDate(e.date)} · {e.open ? 'ouvert' : 'fermé'} par exception
                <Button
                  variant="outline"
                  onClick={(event: MouseEvent<HTMLElement>) =>
                    change(event.currentTarget, setException(year, e.date))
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

export function HolidayEditor({
  year,
  busy,
  onSave,
  onCancel,
}: {
  year: Year
  busy: boolean
  onSave: (y: Year) => void
  onCancel: () => void
}) {
  const [list, set] = useState<Holiday[]>(year.holidays ?? [])
  const [loading, wait] = useState(false)
  const [message, report] = useState('')
  const [wrong, point] = useState<{ index: number; text: string }>()
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // Position des vacances à atteindre après un ajout, un retrait ou une erreur. -1 vise le bouton d’ajout.
  const target = useRef<number>(undefined)
  useEffect(() => heading.current?.focus(), [])
  useEffect(() => {
    if (target.current === undefined) return
    form.current?.querySelector<HTMLElement>('[data-holiday="' + target.current + '"]')?.focus()
    target.current = undefined
  }, [list, wrong])
  function update(next: Holiday[], focus?: number) {
    target.current = focus
    point(undefined)
    set(next)
  }
  const change = (index: number, value: Partial<Holiday>) =>
    update(list.map((h, i) => (i === index ? { ...h, ...value } : h)))
  async function suggest() {
    if (list.length && !confirm('Remplacer les vacances déjà saisies par celles du ministère ?')) return
    wait(true)
    try {
      const number = Number(year.start.slice(0, 4))
      const found = proposeHolidays(await ministry(year.academy, number), number)
      if (found.length) update(found)
      report(found.length
        ? 'Vacances proposées. Vérifie-les avant d’enregistrer.'
        : 'Aucune vacance publiée pour cette année. Saisis-les manuellement.')
    } catch {
      report('Calendrier indisponible. Saisis les vacances manuellement.')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault()
        const errors = list.map((h) => holidayError(year, h))
        const index = errors.findIndex(Boolean)
        if (index >= 0) {
          target.current = index
          return point({ index, text: errors[index]! })
        }
        const holidays = list
          .map((h) => ({ ...h, name: h.name.trim() }))
          .sort((a, b) => a.start.localeCompare(b.start))
        onSave({ ...year, holidays })
      }}
    >
      <h3 ref={heading} tabIndex={-1}>
        Vacances · {year.name}
      </h3>
      <fieldset className="classes" disabled={busy || loading}>
        <p>Académie de {year.academy}. Les jours fériés nationaux sont déjà exclus.</p>
        <Button type="button" variant="outline" onClick={suggest}>
          Proposer les vacances du ministère
        </Button>
        <div role="status">{loading ? 'Recherche du calendrier…' : message}</div>
        {list.map((h, i) => (
          <div key={i} role="group" aria-label={h.name || 'Vacances ' + (i + 1)}>
            <TextInput
              classNames={{ input: 'mantine-focus-always' }}
              required
              label="Nom des vacances"
              data-holiday={i}
              value={h.name}
              error={wrong?.index === i && wrong.text}
              errorProps={{ role: 'alert' }}
              onChange={(e) => change(i, { name: e.target.value })}
            />
            <TextInput
              classNames={{ input: 'mantine-focus-always' }}
              required
              type="date"
              label="Premier jour sans classe"
              value={h.start}
              onChange={(e) => change(i, { start: e.target.value })}
            />
            <TextInput
              classNames={{ input: 'mantine-focus-always' }}
              required
              type="date"
              label="Dernier jour sans classe"
              description="La veille de la reprise."
              value={h.end}
              onChange={(e) => change(i, { end: e.target.value })}
            />
            <Button type="button" variant="subtle" onClick={() => update(list.filter((_, n) => n !== i), -1)}>
              Retirer {h.name || 'ces vacances'}
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          data-holiday={-1}
          onClick={() => update([...list, { name: '', start: '', end: '' }], list.length)}
        >
          Ajouter des vacances
        </Button>
        <Button type="submit">Enregistrer les vacances</Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
      </fieldset>
    </form>
  )
}
