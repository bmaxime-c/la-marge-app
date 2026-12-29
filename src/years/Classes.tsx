import { Button, TextInput } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { classError, newClass, putClass, removableClass, retireClass, type Classroom, type Year } from './model'

export const ClassAdvice = () => (
  <p>
    Pour un double niveau, crée deux classes, par exemple CE1 et CE2. Leurs créneaux peuvent différer : l’une fait des
    maths pendant que l’autre est en arts plastiques.
  </p>
)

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
          classNames={{ input: 'mantine-focus-always' }}
          required
          label="Nom de la classe"
          description="Par exemple CP A. N’indique aucun nom d’élève."
          value={name}
          error={error}
          errorProps={{ role: 'alert' }}
          onChange={(e) => {
            set(e.target.value)
            report(undefined)
          }}
        />
        <Button type="submit">
          {!stored ? 'Créer la classe' : stored.archived ? 'Restaurer sous ce nom' : 'Enregistrer le nom'}
        </Button>
        <Button type="button" variant="subtle" onClick={onCancel}>
          Annuler
        </Button>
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
  onChange,
}: {
  year: Year
  // Pendant la création de l’année, l’action principale est « Créer l’année ».
  creating?: boolean
  hidden: boolean
  busy: boolean
  onEdit: (c: Classroom) => void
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
    if (removableClass(c) && !confirm('Supprimer définitivement la classe « ' + c.name + ' » de ' + year.name + ' ?'))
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
        {!archives && active && (
          <div role="group" aria-label={'Classe active ' + active.name}>
            <p>
              <strong>{active.name}</strong> · classe active
            </p>
            <Button variant="outline" onClick={() => onEdit(active)}>
              Renommer {active.name}
            </Button>
            {removableClass(active) ? (
              <Button variant="subtle" color="red" onClick={() => retire(active)}>
                Supprimer {active.name}
              </Button>
            ) : (
              <Button variant="subtle" onClick={() => retire(active)}>
                Archiver {active.name}
              </Button>
            )}
          </div>
        )}
        {list
          .filter((c) => c !== active)
          .map((c) => (
            <Button
              key={c.id}
              variant="outline"
              onClick={() => (archives ? restore(c) : onChange({ ...year, activeClass: c.id }))}
            >
              {archives ? 'Restaurer' : 'Choisir'} {c.name}
            </Button>
          ))}
        {!archives && (
          <Button variant={creating ? 'outline' : 'filled'} onClick={() => onEdit(newClass(year))}>
            Créer une classe
          </Button>
        )}
        {(archives || year.classes.some((c) => c.archived)) && (
          <Button variant="subtle" onClick={() => toggle(!archives)}>
            {archives ? 'Retour aux classes' : 'Classes archivées'}
          </Button>
        )}
      </fieldset>
    </section>
  )
}
