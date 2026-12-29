import { useState } from 'react'
import { Card, Tile } from '../ui/Card'
import { duration } from '../ui/duration'
import type { IconName } from '../ui/Icon'
import { Note } from '../ui/Note'
import { Select } from '../ui/Select'
import { schoolYear } from '../years/ministry'
import { levels, reference, references, type Level } from './reference'

const years = [...new Set(references.flatMap((r) => Object.values(r.applies).flat()))].sort()
// Année de rentrée du jour, qui change le 1er août. Hors des années couvertes, proposer la plus proche.
export function coveredYear(day: string) {
  const year = Number(day.slice(0, 4)) - (day.slice(5, 7) < '08' ? 1 : 0)
  return Math.min(Math.max(year, years[0]!), years.at(-1)!)
}
const pictures: Record<string, IconName> = {
  francais: 'guide',
  mathematiques: 'calculator',
  langues: 'speech',
  eps: 'ball',
  arts: 'palette',
  sciences: 'flask',
  'histoire-geographie-emc': 'globe',
  'monde-emc': 'globe',
}

export function Subjects({ level: initial, year: start }: { level?: Level; year?: number }) {
  const [level, setLevel] = useState(initial)
  const [year, setYear] = useState(() => start ?? coveredYear(new Date().toLocaleDateString('sv-SE')))
  const official = level && reference(level, year)
  const total = (key: 'annual' | 'weekly') => official!.subjects.reduce((n, s) => n + s[key], 0)
  return (
    <div className="auth-form subjects">
      <Note>Consulte les matières officielles et leurs horaires nationaux. Tes choix ici ne modifient pas ton cahier.</Note>
      <div className="pair">
        <Select label="Niveau" value={level ?? ''} onChange={(e) => setLevel(levels.find((l) => l === e.target.value))}>
          <option value="">Choisir un niveau</option>
          {levels.map((l) => <option key={l}>{l}</option>)}
        </Select>
        <Select label="Année scolaire" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{schoolYear(y)}</option>)}
        </Select>
      </div>
      <Note role="status" good={!!official} icon={official ? 'check' : 'subject'}>
        {official
          ? 'Horaires du ' + level + ' affichés pour ' + schoolYear(year) + '.'
          : 'Choisis un niveau pour afficher ses matières.'}
      </Note>
      {official && (
        <>
          <table>
            <caption>Matières du {level}</caption>
            <thead>
              <tr><th scope="col">Matière</th><th scope="col">Par an</th><th scope="col">Par semaine, en moyenne</th></tr>
            </thead>
            <tbody>
              {official.subjects.map((s) => (
                <tr key={s.id}>
                  <th scope="row"><span className="subject"><Tile icon={pictures[s.id] ?? 'subject'} />{s.name}</span></th>
                  <td>{duration(s.annual * 60)}</td>
                  <td>{duration(s.weekly)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row">Total</th><td>{duration(total('annual') * 60)}</td><td>{duration(total('weekly'))}</td></tr>
            </tfoot>
          </table>
          <Card
            icon="flag"
            title={
              <a href={official.source.url} target="_blank" rel="noreferrer">
                {official.source.title} (nouvel onglet)
              </a>
            }
            details={['Source officielle des horaires', 'Version du référentiel : ' + official.version]}
          />
        </>
      )}
    </div>
  )
}
