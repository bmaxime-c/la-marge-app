import { useState } from 'react'
import { levels, reference, references, type Level } from './reference'

const years = [...new Set(references.flatMap((r) => Object.values(r.applies).flat()))].sort()
// L’année scolaire change le 1er août. Hors des années couvertes, proposer la plus proche.
export function schoolYear(day: string) {
  const year = Number(day.slice(0, 4)) - (day.slice(5, 7) < '08' ? 1 : 0)
  return Math.min(Math.max(year, years[0]!), years.at(-1)!)
}
const duration = (minutes: number) =>
  Math.floor(minutes / 60) + ' h' + (minutes % 60 ? ' ' + String(minutes % 60).padStart(2, '0') : '')

export function Subjects({ level: initial, year: start }: { level?: Level; year?: number }) {
  const [level, setLevel] = useState(initial)
  const [year, setYear] = useState(() => start ?? schoolYear(new Date().toLocaleDateString('sv-SE')))
  const official = level && reference(level, year)
  const total = (key: 'annual' | 'weekly') => official!.subjects.reduce((n, s) => n + s[key], 0)
  return (
    <div className="auth-form subjects">
      <p>Consulte les matières officielles et leurs horaires nationaux. Tes choix ici ne modifient pas ton cahier.</p>
      <label>
        Niveau
        <select value={level ?? ''} onChange={(e) => setLevel(levels.find((l) => l === e.target.value))}>
          <option value="">Choisir un niveau</option>
          {levels.map((l) => <option key={l}>{l}</option>)}
        </select>
      </label>
      <label>
        Année scolaire
        <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y + '-' + (y + 1)}</option>)}
        </select>
      </label>
      <p role="status">
        {official
          ? 'Horaires du ' + level + ' affichés pour ' + year + '-' + (year + 1) + '.'
          : 'Choisis un niveau pour afficher ses matières.'}
      </p>
      {official && (
        <>
          <table>
            <caption>Matières du {level}</caption>
            <thead>
              <tr><th scope="col">Matière</th><th scope="col">Par an</th><th scope="col">Par semaine, en moyenne</th></tr>
            </thead>
            <tbody>
              {official.subjects.map((s) => (
                <tr key={s.id}><th scope="row">{s.name}</th><td>{s.annual} h</td><td>{duration(s.weekly)}</td></tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row">Total</th><td>{total('annual')} h</td><td>{duration(total('weekly'))}</td></tr>
            </tfoot>
          </table>
          <p>
            Source :{' '}
            <a href={official.source.url} target="_blank" rel="noreferrer">
              {official.source.title} (nouvel onglet)
            </a>
            <br />
            Version du référentiel : {official.version}
          </p>
        </>
      )}
    </div>
  )
}
