import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { Year } from '../years/model'
import { Badge, Card, Tile } from '../ui/Card'
import { duration } from '../ui/duration'
import { LoadProblem, SaveFeedback } from '../ui/Feedback'
import { IconButton, type IconName } from '../ui/Icon'
import { Note } from '../ui/Note'
import { Select } from '../ui/Select'
import { ActionsCell, ActionsHeader } from '../ui/Table'
import { schoolYear } from '../years/ministry'
import type { YearStatus } from '../years/Years'
import {
  appearance, newSubject, putOfficial, putSubject, restore, retire, subjectError, used,
  type CustomSubject,
} from './model'
import { MySubjects } from './MySubjects'
import { levels, reference, references, type Level } from './reference'
import type { Saved, SubjectStore } from './store'
import { SubjectForm } from './SubjectForm'
import { useSubjects } from './useSubjects'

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

type Draft = { subject: CustomSubject; official?: boolean }

export function Subjects({ level: first, year: start, store, years: readYears, initial, ref }: {
  level?: Level
  year?: number
  // Sans accès à la base, l’écran ne montre que le référentiel.
  store?: SubjectStore
  years?: () => Promise<Year[]>
  initial?: Saved
  ref?: Ref<YearStatus>
}) {
  const book = useSubjects(store, readYears, initial)
  const { saved, pending, failed } = book
  const [draft, edit] = useState<Draft>()
  const [archives, toggle] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  // Élément qui a ouvert le formulaire, ou à défaut le titre de la liste.
  const origin = useRef<HTMLElement | null>(null)
  const returning = useRef(false)
  useImperativeHandle(ref, () => ({ unsaved: Boolean(draft || failed), pending }), [draft, failed, pending])
  useEffect(() => {
    if (draft || pending || !returning.current) return
    returning.current = false
    ;(origin.current?.isConnected ? origin.current : heading.current)?.focus()
  }, [draft, pending, saved, archives])
  // Après « Réessayer », le bouton disparaît. Reprendre au titre de l’écran.
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || !(saved || book.problem)) return
    retried.current = false
    document.getElementById('subject-heading')?.focus()
  }, [saved, book.problem])

  const locked = pending || failed
  function open(next: Draft) {
    origin.current = document.activeElement as HTMLElement
    book.tell('')
    edit(next)
  }
  function close() {
    returning.current = true
    edit(undefined)
  }
  // Le bouton activé disparaît après l’enregistrement.
  function leave() {
    origin.current = null
    close()
  }
  async function remove(subject: CustomSubject) {
    if (!saved || !readYears) return
    book.lock(true)
    let list: Year[]
    try {
      list = await readYears()
    } catch {
      book.tell('Retrait impossible : tes années n’ont pas pu être lues. Vérifie ta connexion, puis réessaie.')
      return
    } finally {
      book.lock(false)
    }
    const inUse = used(list, subject.id)
    const announced = !used(book.placed, subject.id)
    book.place(list)
    if (!inUse && !confirm('Supprimer définitivement la matière « ' + subject.name + ' » ?')) return
    void book.write(retire(saved.data, subject.id, inUse), () => {
      leave()
      // Le bouton annonçait une suppression.
      if (inUse && announced) book.tell('Enregistré. « ' + subject.name + ' » est utilisée dans un créneau : elle est archivée.')
    })
  }
  const [level, setLevel] = useState(first)
  const [year, setYear] = useState(() => start ?? coveredYear(new Date().toLocaleDateString('sv-SE')))
  const official = level && reference(level, year)
  const total = (key: 'annual' | 'weekly') => official!.subjects.reduce((n, s) => n + s[key], 0)
  return (
    <div className="subjects">
      {draft && saved && (
        <SubjectForm
          settings={saved.data}
          draft={draft.subject}
          official={draft.official}
          busy={locked}
          onCancel={close}
          onSave={(subject) =>
            void book.write(
              draft.official
                ? putOfficial(saved.data, subject.id, subject)
                : putSubject(saved.data, subject),
              close,
            )}
        />
      )}
      <div hidden={Boolean(draft)}>
      {book.problem && (
        <LoadProblem
          message={book.problem === 'invalid'
            ? 'Tes matières enregistrées sont illisibles. Rien n’a été modifié. Réessaie ou signale le problème.'
            : 'Chargement de tes matières impossible. Vérifie ta connexion Internet, puis réessaie.'}
          retry={() => {
            retried.current = true
            void book.load()
          }}
        />
      )}
      <div className="auth-form">
      <Note>
        Le niveau et l’année servent à consulter les horaires nationaux. Tes matières, leurs couleurs et leurs
        abréviations valent pour tout ton cahier. N’y indique aucun nom de personne.
      </Note>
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
              <tr><th scope="col">Matière</th><th scope="col">Par an</th><th scope="col">Par semaine, en moyenne</th>{saved && <ActionsHeader />}</tr>
            </thead>
            <tbody>
              {official.subjects.map((s) => (
                <tr key={s.id}>
                  <th scope="row" {...(saved && { 'aria-labelledby': 'matiere-' + s.id })}>
                    <span className="subject" id={saved && 'matiere-' + s.id}>
                      <Tile icon={pictures[s.id] ?? 'subject'} color={saved && appearance(saved.data, s.id).color} />
                      {s.name}
                    </span>
                    {saved && appearance(saved.data, s.id).abbreviation && (
                      <span className="subject-tools">
                        <Badge color={appearance(saved.data, s.id).color}>{appearance(saved.data, s.id).abbreviation}</Badge>
                      </span>
                    )}
                  </th>
                  <td>{duration(s.annual * 60)}</td>
                  <td>{duration(s.weekly)}</td>
                  {saved && (
                    <ActionsCell>
                      <IconButton
                        icon="pencil"
                        hint="Couleur et abréviation"
                        label={'Personnaliser ' + s.name}
                        disabled={locked}
                        onClick={() =>
                          open({
                            official: true,
                            subject: { id: s.id, name: s.name, archived: false, ...appearance(saved.data, s.id) },
                          })}
                      />
                    </ActionsCell>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row">Total</th><td>{duration(total('annual') * 60)}</td><td>{duration(total('weekly'))}</td>{saved && <ActionsCell />}</tr>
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
      {store && !saved && !book.problem && <p role="status">Chargement de tes matières…</p>}
      {saved && (
        <MySubjects
          settings={saved.data}
          archives={archives}
          busy={locked}
          heading={heading}
          usedIds={(id) => used(book.placed, id)}
          onArchives={() => {
            book.tell('')
            origin.current = null
            returning.current = true
            toggle(!archives)
          }}
          onCreate={() => open({ subject: newSubject(saved.data) })}
          onEdit={(subject) => open({ subject })}
          onRetire={(subject) => void remove(subject)}
          onRestore={(subject) => {
            const next = { ...subject, archived: false }
            if (subjectError(saved.data, next).name) open({ subject: next })
            else void book.write(restore(saved.data, subject.id), () => {
              origin.current = null
              returning.current = true
            })
          }}
        />
      )}
      </div>
      {store && (
        <SaveFeedback
          status={book.status}
          pending={pending}
          failed={failed}
          conflict={book.conflict}
          retry={() => void book.retry()}
          reload={() => void book.reload().then((done) => done && close())}
        />
      )}
    </div>
  )
}
