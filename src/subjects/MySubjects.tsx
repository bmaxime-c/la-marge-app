import { Button, VisuallyHidden } from '@mantine/core'
import type { RefObject } from 'react'
import { Badge, Card } from '../ui/Card'
import { Icon, IconButton } from '../ui/Icon'
import { palette, type CustomSubject, type Settings } from './model'

export function MySubjects({ settings, archives, busy, heading, usedIds, onArchives, onCreate, onEdit, onRetire, onRestore }: {
  settings: Settings
  archives: boolean
  busy: boolean
  heading: RefObject<HTMLHeadingElement | null>
  usedIds: (id: string) => boolean
  onArchives: () => void
  onCreate: () => void
  onEdit: (s: CustomSubject) => void
  onRetire: (s: CustomSubject) => void
  onRestore: (s: CustomSubject) => void
}) {
  const list = settings.custom.filter((s) => s.archived === archives)
  return (
    <section aria-label="Mes matières">
      <h4 ref={heading} tabIndex={-1}>{archives ? 'Matières archivées' : 'Mes matières'}</h4>
      <fieldset className="classes" disabled={busy}>
        {!list.length && (
          <p>{archives ? 'Aucune matière archivée.' : 'Ajoute ce que les matières officielles ne couvrent pas, par exemple Jardin.'}</p>
        )}
        {list.length > 0 && (
          <ul className="cards">
            {list.map((s) => (
              <li key={s.id}>
                <Card
                  icon="subject"
                  color={s.color}
                  title={s.name}
                  details={[
                    s.abbreviation && <Badge color={s.color}>{s.abbreviation}</Badge>,
                    'Couleur : ' + palette.find((c) => c.id === s.color)?.name,
                    'Sans volume national',
                  ]}
                >
                  {archives ? (
                    <Button variant="outline" onClick={() => onRestore(s)}>
                      Restaurer
                      <VisuallyHidden> {s.name}</VisuallyHidden>
                    </Button>
                  ) : (
                    <div className="card-actions">
                      <IconButton icon="pencil" hint="Modifier" label={'Modifier ' + s.name} onClick={() => onEdit(s)} />
                      <Button
                        variant="subtle"
                        leftSection={<Icon name={usedIds(s.id) ? 'archive' : 'trash'} />}
                        onClick={() => onRetire(s)}
                      >
                        {usedIds(s.id) ? 'Archiver' : 'Supprimer'}
                        <VisuallyHidden> {s.name}</VisuallyHidden>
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
            <Button leftSection={<Icon name="plus" />} onClick={onCreate}>
              Créer une matière
            </Button>
          )}
          <Button variant="subtle" leftSection={<Icon name={archives ? 'left' : 'archive'} />} onClick={onArchives}>
            {archives ? 'Retour aux matières' : 'Matières archivées'}
          </Button>
        </div>
      </fieldset>
    </section>
  )
}
