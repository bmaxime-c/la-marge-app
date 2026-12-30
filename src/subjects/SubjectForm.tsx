import { Button, TextInput } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { Choices } from '../ui/Choices'
import { Icon } from '../ui/Icon'
import { abbreviationError, palette, subjectError, type CustomSubject, type Settings } from './model'

// Créer ou modifier une matière. `official` fige son nom. Réutilisable hors de l’écran « Matières ».
export function SubjectForm({ settings, draft, official, busy, onSave, onCancel }: {
  settings: Settings
  draft: CustomSubject
  official?: boolean
  busy: boolean
  onSave: (subject: CustomSubject) => void
  onCancel: () => void
}) {
  const [subject, set] = useState(draft)
  const [errors, report] = useState<{ name?: string; abbreviation?: string }>({})
  const name = useRef<HTMLInputElement>(null)
  const abbreviation = useRef<HTMLInputElement>(null)
  const stored = settings.custom.find((s) => s.id === draft.id)
  useEffect(() => (official ? abbreviation : name).current?.focus(), [official])
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const found = official
          ? { abbreviation: abbreviationError(subject.abbreviation) }
          : subjectError(settings, subject)
        report(found)
        if (found.name) name.current?.focus()
        else if (found.abbreviation) abbreviation.current?.focus()
        else onSave(subject)
      }}
    >
      <fieldset className="classes" disabled={busy}>
        <legend>
          {official ? 'Personnaliser ' + draft.name
            : !stored ? 'Nouvelle matière'
              : stored.archived ? 'Restaurer ' + stored.name : 'Modifier ' + stored.name}
        </legend>
        {stored?.archived && <p>Une autre matière porte déjà ce nom. Donne un nouveau nom à la matière restaurée.</p>}
        {official ? (
          <p>Son nom et ses horaires officiels ne changent pas.</p>
        ) : (
          <TextInput
            ref={name}
            required
            label="Nom de la matière"
            description="Par exemple Jardin. N’indique aucun nom de personne."
            value={subject.name}
            error={errors.name}
            onChange={(e) => {
              set({ ...subject, name: e.target.value })
              report({})
            }}
          />
        )}
        <TextInput
          ref={abbreviation}
          label="Abréviation (facultative)"
          description="8 caractères au plus, par exemple EPS."
          value={subject.abbreviation ?? ''}
          error={errors.abbreviation}
          onChange={(e) => {
            set({ ...subject, abbreviation: e.target.value })
            report({})
          }}
        />
        <Choices
          legend="Couleur"
          name="couleur"
          value={subject.color}
          onChange={(color) => set({ ...subject, color })}
          options={palette.map((c) => [c.id, <><span className="swatch" data-color={c.id} aria-hidden="true" /> {c.name}</>])}
        />
        <div className="actions">
          <Button type="submit" leftSection={<Icon name="check" />}>
            {!official && !stored ? 'Créer la matière' : stored?.archived ? 'Restaurer sous ce nom' : 'Enregistrer'}
          </Button>
          <Button type="button" variant="subtle" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </fieldset>
    </form>
  )
}
