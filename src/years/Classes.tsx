import { Button, TextInput, VisuallyHidden } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { Card } from '../ui/Card'
import { duration } from '../ui/duration'
import { Icon, IconButton } from '../ui/Icon'
import { Note } from '../ui/Note'
import { weekHours } from './hours'
import { classError, newClass, putClass, removableClass, retireClass, type Classroom, type Year } from './model'

export const ClassAdvice = () => (
  <Note>
    Pour un double niveau, crée deux classes, par exemple CE1 et CE2. Leurs créneaux peuvent différer : l’une fait des
    maths pendant que l’autre est en arts plastiques.
  </Note>
)

function hoursOf(year: Year, classroom: Classroom) {
  const { minutes, missing } = weekHours(year, classroom)
  if (!missing.length) return duration(minutes) + ' par semaine'
  return minutes ? 'Horaires à compléter · ' + duration(minutes) : 'Horaires à renseigner'
}

export function ClassEditor({
  year,
  draft,
  onSave,
  onCancel,
  busy,
}: {
  year: Year
  draft: Classroom
  onSave: (y: Year) => void
  onCancel: () => void
  busy: boolean
}) {
  const [name, set] = useState(draft.name)
  const [error, report] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  const stored = year.classes.find((c) => c.id === draft.id)
  useEffect(() => field.current?.focus(), [])
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const next = { ...draft, name }
        const problem = classError(year, next)
        report(problem)
        if (problem) field.current?.focus()
        else onSave(putClass(year, next))
      }}
    >
      <fieldset className="classes" disabled={busy}>
        <legend>
          {!stored ? 'Nouvelle classe' : stored.archived ? 'Restaurer ' + stored.name : 'Renommer ' + stored.name}
        </legend>
        {stored?.archived && (
          <p>Une autre classe porte déjà ce nom. Donne un nouveau nom à la classe restaurée.</p>
        )}
        <TextInput
          ref={field}
          required
          label="Nom de la classe"
          description="Par exemple CP A. N’indique aucun nom d’élève."
          value={name}
          error={error}
          onChange={(e) => {
            set(e.target.value)
            report(undefined)
          }}
        />
        <div className="actions">
          <Button type="submit" leftSection={<Icon name="check" />}>
            {!stored ? 'Créer la classe' : stored.archived ? 'Restaurer sous ce nom' : 'Enregistrer le nom'}
          </Button>
          <Button type="button" variant="subtle" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </fieldset>
    </form>
  )
}

export function Classes({
  year,
  creating,
  hidden,
  busy,
  onEdit,
  onHours,
  onChange,
}: {
  year: Year
  // Pendant la création de l’année, l’action principale est « Créer l’année ».
  creating?: boolean
  hidden: boolean
  busy: boolean
  onEdit: (c: Classroom) => void
  // Absente pendant la création de l’année. Les horaires se règlent ensuite.
  onHours?: (c: Classroom) => void
  onChange: (y: Year) => void
}) {
  const [archives, toggle] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const opened = useRef(false)
  const list = year.classes.filter((c) => c.archived === archives)
  const active = year.classes.find((c) => c.id === year.activeClass)
  // Un changement du calendrier ne touche pas cette liste et garde son propre focus.
  const shown = JSON.stringify([year.activeClass, year.classes.map((c) => [c.id, c.name, c.archived])])
  // Le bouton activé disparaît après chaque action. Ramener le focus au titre de la section.
  useEffect(() => {
    if (opened.current && !hidden) heading.current?.focus()
    opened.current = true
  }, [shown, hidden, archives])

  function retire(c: Classroom) {
    const lost = c.hours ? ' et ses horaires' : ''
    if (removableClass(c) && !confirm('Supprimer définitivement la classe « ' + c.name + ' » de ' + year.name + lost + ' ?'))
      return
    onChange(retireClass(year, c.id))
  }
  function restore(c: Classroom) {
    const next = { ...c, archived: false }
    if (classError(year, next)) onEdit(next)
    else onChange(putClass(year, next))
  }
  if (hidden) return null
  return (
    <section aria-label="Classes de l’année">
      <h4 ref={heading} tabIndex={-1}>
        {archives ? 'Classes archivées' : 'Classes'} · {year.name}
      </h4>
      <fieldset className="classes" disabled={busy}>
        {!archives && !active && (
          <p>{list.length ? 'Choisis la classe à utiliser.' : 'Aucune classe. Crée ta première classe, par exemple CP A.'}</p>
        )}
        {archives && !list.length && <p>Aucune classe archivée.</p>}
        {list.length > 0 && (
          <ul className="cards">
            {list.map((c) => (
              <li key={c.id}>
                <Card
                  icon="people"
                  title={c.name}
                  active={c === active}
                  details={[
                    c === active && (
                      <>
                        <Icon name="check" size={16} /> Classe active
                      </>
                    ),
                    onHours && hoursOf(year, c),
                  ]}
                >
                {c !== active && (
                  <Button variant="outline" onClick={() => (archives ? restore(c) : onChange({ ...year, activeClass: c.id }))}>
                    {archives ? 'Restaurer' : 'Choisir'}
                    <VisuallyHidden> {c.name}</VisuallyHidden>
                  </Button>
                )}
                {!archives && onHours && (
                  <Button variant="outline" leftSection={<Icon name="clock" />} onClick={() => onHours(c)}>
                    Régler les horaires
                    <VisuallyHidden> de {c.name}</VisuallyHidden>
                  </Button>
                )}
                {!archives && (
                  <div className="card-actions">
                    <IconButton icon="pencil" hint="Renommer" label={'Renommer ' + c.name} onClick={() => onEdit(c)} />
                    <Button
                      variant="subtle"
                      leftSection={<Icon name={removableClass(c) ? 'trash' : 'archive'} />}
                      onClick={() => retire(c)}
                    >
                      {removableClass(c) ? 'Supprimer' : 'Archiver'}
                      <VisuallyHidden> {c.name}</VisuallyHidden>
                    </Button>
                  </div>
                )}
                </Card>
              </li>
            ))}
          </ul>
        )}
        <div className="actions">
          {!archives && (
            <Button
              variant={creating ? 'outline' : 'filled'}
              leftSection={<Icon name="plus" />}
              onClick={() => onEdit(newClass(year))}
            >
              Créer une classe
            </Button>
          )}
          {(archives || year.classes.some((c) => c.archived)) && (
            <Button
              variant="subtle"
              leftSection={<Icon name={archives ? 'left' : 'archive'} />}
              onClick={() => toggle(!archives)}
            >
              {archives ? 'Retour aux classes' : 'Classes archivées'}
            </Button>
          )}
        </div>
      </fieldset>
    </section>
  )
}
