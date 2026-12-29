import { Button } from '@mantine/core'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Subjects } from '../subjects/Subjects'
import { Workspace } from '../Workspace'
import { forget, reachable, recall, remember, reopen } from './folder'
import { filename, read, save, type Year } from './model'
import { Years, type Picker, type YearStatus } from './Years'

type Folder = FileSystemDirectoryHandle
type Opened = { folder: Folder; years: Year[]; visit: number }
const same = (a: Year[], b: Year[]) => JSON.stringify(a) === JSON.stringify(b)
const supported = () => typeof window !== 'undefined' && Boolean((window as Picker).showDirectoryPicker)

// Aucun écran de travail sans dossier accessible. Un dossier perdu masque l’espace sans le démonter,
// ce qui conserve la saisie en cours.
export function Notebook({ owner, status, heading, busy, notice, error, onLogout, children }: {
  owner: string
  status: RefObject<YearStatus | null>
  heading: RefObject<HTMLHeadingElement | null>
  busy: boolean
  notice?: string
  error?: string
  onLogout: () => void
  children: ReactNode
}) {
  const [known, know] = useState<Folder>()
  const [keep, setKeep] = useState(false)
  const [opened, open] = useState<Opened>()
  const [lost, lose] = useState<{ unsaved: boolean }>()
  const [pending, lock] = useState(true)
  const [message, tell] = useState('')
  const alertHeading = useRef<HTMLHeadingElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)

  // Rouvrir sans clic le dossier mémorisé, si le navigateur l’autorise encore.
  useEffect(() => {
    if (!supported()) return
    let mounted = true
    async function resume() {
      try {
        const folder = await recall(owner)
        if (!mounted || !folder) return
        know(folder)
        setKeep(true)
        const result = await reopen(folder, owner, false)
        if (!mounted) return
        if (result.years) {
          refocus.current = document.activeElement?.id === 'folder-heading'
          open({ folder, years: result.years, visit: 0 })
        } else tell(result.problem)
      } catch {
        // Sans stockage du navigateur, l’enseignant choisit son dossier.
      } finally {
        if (mounted) lock(false)
      }
    }
    void resume()
    return () => {
      mounted = false
    }
  }, [owner])

  // La perte du dossier est aussi détectée sans attendre une sauvegarde.
  const folder = opened?.folder
  useEffect(() => {
    if (!folder || lost) return
    let watching = true
    async function look() {
      if (document.visibilityState !== 'visible' || (await reachable(folder!)) || !watching) return
      lose({ unsaved: Boolean(status.current?.unsaved) })
      tell('')
    }
    const timer = window.setInterval(look, 5000)
    window.addEventListener('focus', look)
    return () => {
      watching = false
      window.clearInterval(timer)
      window.removeEventListener('focus', look)
    }
  }, [folder, lost, status])

  useEffect(() => {
    if (lost) alertHeading.current?.focus()
  }, [lost])
  // Le bouton activé peut disparaître. Ramener le focus au titre de l’écran affiché.
  useEffect(() => {
    if (pending || !refocus.current) return
    refocus.current = false
    if (lost) alertHeading.current?.focus()
    else if (!opened) heading.current?.focus()
    else
      [...(workspace.current?.querySelectorAll<HTMLElement>('.account h2') ?? [])]
        .find((title) => title.offsetParent)
        ?.focus()
  }, [pending, lost, opened, heading])

  async function checkFolder() {
    if (!folder || (await reachable(folder))) return
    lose({ unsaved: Boolean(status.current?.unsaved) })
    tell('')
  }
  // Aligne la mémoire du navigateur sur le choix de l’enseignant. Renvoie un message en cas d’échec.
  async function memorize(target: Folder | undefined) {
    try {
      if (target) await remember(owner, target)
      else await forget(owner)
      know(target)
      return ''
    } catch {
      return target
        ? 'Dossier ouvert, mais non mémorisé par ce navigateur. Tu devras le choisir à nouveau la prochaine fois.'
        : 'Ce navigateur n’a pas pu oublier le dossier. Réessaie.'
    }
  }
  const follow = async (target: Folder) => (keep || known ? memorize(keep ? target : undefined) : '')
  function enter(target: Folder, years: Year[]) {
    open({ folder: target, years, visit: (opened?.visit ?? 0) + 1 })
    lose(undefined)
  }
  async function move(target: Folder) {
    if (opened) open({ ...opened, folder: target })
    lose(undefined)
    return follow(target)
  }
  async function retry() {
    const target = folder ?? known
    if (!target || pending) return
    refocus.current = true
    lock(true)
    tell('')
    const result = await reopen(target, owner)
    if (!result.years) tell(result.problem)
    else if (opened && (status.current?.unsaved || same(result.years, status.current?.years ?? []))) lose(undefined)
    else enter(target, result.years)
    lock(false)
  }
  async function choose() {
    if (pending) return
    if (status.current?.pending) return tell('Une opération sur le dossier est en cours. Attends sa fin.')
    refocus.current = true
    lock(true)
    try {
      const target = await (window as Picker).showDirectoryPicker!({ mode: 'readwrite' })
      const found = await read(target, owner)
      const work = opened && status.current
      if (work && lost) {
        // Même cahier à un autre emplacement, par exemple après un changement de lettre de lecteur.
        let moved = same(found, work.years)
        if (!moved && !found.length) {
          if (!confirm('Ce dossier ne contient aucune année. Y enregistrer le cahier ouvert dans cet onglet ?')) return
          await save(target, owner, work.years, found)
          moved = true
        }
        if (moved) return tell(await move(target))
      } else if (opened && (await target.isSameEntry(opened.folder))) return tell('Ce dossier est déjà ouvert.')
      if (work?.unsaved && !confirm('Abandonner les modifications non enregistrées et ouvrir le cahier de ce dossier ?'))
        return
      enter(target, found)
      tell(await follow(target))
    } catch (problem) {
      // Fermer la fenêtre de choix laisse tout en l’état.
      if (problem instanceof DOMException && problem.name === 'AbortError') return
      tell('Dossier non ouvert. Vérifie les droits, le compte et le fichier ou choisis un autre dossier.')
    } finally {
      lock(false)
    }
  }
  async function changeKeep(value: boolean) {
    setKeep(value)
    if (!opened || lost) return
    const problem = await memorize(value ? opened.folder : undefined)
    if (problem) setKeep(!value)
    tell(problem || (value ? 'Dossier mémorisé.' : 'Dossier oublié sur cet ordinateur. Tes fichiers restent intacts.'))
  }

  const remembering = (
    <>
      <label className="keep">
        <input type="checkbox" checked={keep} onChange={(e) => changeKeep(e.target.checked)} />
        Se souvenir de ce dossier sur cet ordinateur
      </label>
      <p>Laisse la case décochée sur un ordinateur partagé.</p>
    </>
  )
  const reopenable = folder ?? known
  return (
    <>
      {(!opened || lost) && (
        <section className="auth-panel" aria-labelledby="folder-heading">
          <h2 id="folder-heading" ref={opened ? alertHeading : heading} tabIndex={-1}>
            {lost ? 'Dossier inaccessible' : 'Dossier du cahier'}
          </h2>
          {notice && <p role="status">{notice}</p>}
          {lost && (
            <p role="alert">
              Le dossier « {folder?.name} » n’est plus accessible. S’il est sur une clé USB, rebranche-la puis réessaie.
              Si son emplacement a changé, choisis-le à nouveau.
              {lost.unsaved && ' Tes modifications non enregistrées sont conservées dans cet onglet. Ne le ferme pas.'}
            </p>
          )}
          {!supported() ? (
            <p>La Marge enregistre ton cahier dans un dossier local. Utilise Chrome ou Edge sur ordinateur.</p>
          ) : (
            <>
              {!opened && (
                <p>
                  Choisis le dossier privé de ton cahier pour continuer. Les années y sont enregistrées dans {filename} en
                  clair.
                </p>
              )}
              <fieldset className="classes" disabled={pending || busy}>
                {reopenable && <Button onClick={retry}>{lost ? 'Réessayer' : 'Rouvrir ' + reopenable.name}</Button>}
                {remembering}
                <Button variant={reopenable ? 'outline' : 'filled'} onClick={choose}>
                  {reopenable ? 'Choisir un autre dossier' : 'Choisir mon dossier'}
                </Button>
              </fieldset>
              <p role={message ? 'alert' : undefined}>{message}</p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="auth-actions">
            <Button variant="subtle" disabled={busy} onClick={onLogout}>
              Se déconnecter
            </Button>
          </div>
        </section>
      )}
      {opened && (
        <div ref={workspace} hidden={Boolean(lost)}>
          <Workspace
            subjects={<Subjects />}
            settings={
              <Years
                key={opened.visit}
                ref={status}
                owner={owner}
                folder={opened.folder}
                initial={opened.years}
                onMove={move}
                onFailure={checkFolder}
              />
            }
          >
            {children}
            <fieldset className="classes" disabled={pending}>
              <legend>Dossier du cahier</legend>
              <p>
                Dossier ouvert : <strong>{opened.folder.name}</strong>
              </p>
              {remembering}
              <Button variant="outline" onClick={choose}>
                Changer de dossier
              </Button>
              <p role="status">{lost ? '' : message}</p>
            </fieldset>
          </Workspace>
        </div>
      )}
    </>
  )
}
