import { createTheme, MantineProvider } from '@mantine/core'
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

export function Theme({ children }: { children: ReactNode }) {
  return <MantineProvider theme={theme} defaultColorScheme="auto">{children}</MantineProvider>
}
