import { resolve } from 'node:path'
import { ESLint } from 'eslint'
import { expect, test } from 'vitest'

const eslint = new ESLint()
const filePath = 'src/Exemple.tsx'

test('signale les obstacles du TSX sur la bonne ligne puis accepte la correction', async () => {
  const [result] = await eslint.lintText(`const titre: string = 'Lecture'
const image = <img src="livre.png" />
const action = <div onClick={ouvrir}>{titre}</div>
const support = <ImageSupport src="page.png" />`, { filePath })

  expect(result.filePath).toBe(resolve(filePath))
  expect(result.messages).toEqual(expect.arrayContaining([
    expect.objectContaining({ line: 2, ruleId: 'jsx-a11y/alt-text', severity: 2 }),
    expect.objectContaining({ line: 3, ruleId: 'jsx-a11y/click-events-have-key-events', severity: 2 }),
    expect.objectContaining({ line: 4, ruleId: 'jsx-a11y/alt-text', severity: 2 }),
  ]))

  const [corrected] = await eslint.lintText(`const titre: string = 'Lecture'
const image = <img src="livre.png" alt="Livre ouvert" />
const action = <button type="button" onClick={ouvrir}>{titre}</button>
const support = <ImageSupport src="page.png" alt="Page de lecture" />`, { filePath })
  expect(corrected.messages).toEqual([])
})
