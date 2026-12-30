import { createTheme, MantineProvider, type CSSVariablesResolver } from '@mantine/core'
import type { ReactNode } from 'react'
import '@mantine/core/styles/baseline.css'
import '@mantine/core/styles/default-css-variables.css'
import '@mantine/core/styles/global.css'
import './theme.css'

const theme = createTheme({
  primaryColor: 'teal',
  primaryShade: 9,
  defaultRadius: 'md',
  focusRing: 'always',
  components: {
    Button: {
      defaultProps: { size: 'md' },
      styles: { root: { minHeight: 44, minWidth: 44 } },
    },
    TextInput: {
      defaultProps: { size: 'md', errorProps: { role: 'alert' } },
      classNames: { input: 'mantine-focus-always' },
      styles: {
        input: {
          minHeight: 44,
          borderColor: 'var(--mantine-color-dimmed)',
          color: 'var(--mantine-color-text)',
        },
      },
    },
  },
})

// Au survol, Mantine éclaircirait la nuance 9 : le texte blanc passerait sous 4,5:1.
const resolver: CSSVariablesResolver = () => {
  const survol = { '--mantine-color-teal-filled-hover': '#066649' }
  return { variables: {}, light: survol, dark: survol }
}

export function Theme({ children }: { children: ReactNode }) {
  return <MantineProvider theme={theme} cssVariablesResolver={resolver} defaultColorScheme="auto">{children}</MantineProvider>
}
