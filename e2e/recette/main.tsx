import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button, Modal, TextInput } from '@mantine/core'
import { Theme } from '../../src/Theme'
import '@mantine/core/styles/UnstyledButton.css'
import '@mantine/core/styles/Button.css'
import '@mantine/core/styles/CloseButton.css'
import '@mantine/core/styles/Input.css'
import '@mantine/core/styles/Paper.css'
import '@mantine/core/styles/Overlay.css'
import '@mantine/core/styles/ModalBase.css'
import '@mantine/core/styles/Modal.css'

function ReportFictif() {
  const [ouvert, ouvrir] = useState(false)
  const [destination, saisir] = useState('')
  const [verifie, verifier] = useState(false)
  const erreur = verifie && !destination.trim()

  return (
    <main>
      <h1>Journée fictive</h1>
      <Button id="ouvrir" onClick={() => ouvrir(true)}>Reporter la séance</Button>
      <Modal opened={ouvert} onClose={() => ouvrir(false)} title="Reporter la séance A"
        closeButtonProps={{ 'aria-label': 'Fermer', size: 44 }} transitionProps={{ duration: 0 }}>
        <form onSubmit={event => {
          event.preventDefault()
          verifier(true)
        }}>
          <TextInput id="destination" data-autofocus label="Destination" value={destination}
            onChange={event => {
              saisir(event.currentTarget.value)
              verifier(false)
            }}
            error={erreur && 'Indiquez un jour pour le report.'}
            errorProps={{ role: 'alert', c: 'var(--mantine-color-text)' }} />
          <Button mt="md" type="submit" id="confirmer">Vérifier le report</Button>
          {verifie && !erreur && <p role="status">Simulation vers « {destination} ». Aucun changement.</p>}
        </form>
      </Modal>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Theme><ReportFictif /></Theme>)
