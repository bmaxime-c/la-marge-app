import parser from '@typescript-eslint/parser'
import jsxA11y from 'eslint-plugin-jsx-a11y'

export default [
  {
    ...jsxA11y.flatConfigs.recommended,
    files: ['**/*.{tsx,jsx}'],
    languageOptions: { parser },
    settings: {
      'jsx-a11y': {
        components: { ImageSupport: 'img' },
      },
    },
  },
]
