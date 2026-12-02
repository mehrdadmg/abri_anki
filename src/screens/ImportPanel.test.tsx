import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { db, resetDb } from '../db/db'
import { addNote, createDeck } from '../db/repo'
import ImportPanel from './ImportPanel'

beforeEach(resetDb)

test('preview marks ok, duplicate and invalid rows, then imports', async () => {
  const deck = await createDeck('W')
  await addNote(deck.id, { german: 'die Zange', persian: 'انبردست', russian: 'клещи', example: 'Die Zange hängt.' })
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <ImportPanel />
    </MemoryRouter>,
  )
  await screen.findByRole('option', { name: 'W' })
  await user.click(screen.getByLabelText('Text to import'))
  await user.paste('"die Zange";"انبردستклещиDie Zange hängt."\n"der Kran";"جرثقیلкранDer Kran hebt."\n"x"')
  await user.click(screen.getByRole('button', { name: 'Preview' }))
  expect(await screen.findByText('1 ok · 1 duplicates · 1 invalid')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^Import/ }))
  expect(await screen.findByText('Added 1 · Updated 0 · Skipped 1 · Invalid 1')).toBeInTheDocument()
  expect(await db.notes.count()).toBe(2)
})

test('a row with the wrong number of fields becomes valid once edited in the preview', async () => {
  await createDeck('W')
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <ImportPanel />
    </MemoryRouter>,
  )
  await screen.findByRole('option', { name: 'W' })
  await user.click(screen.getByLabelText('Text to import'))
  await user.paste('"der Kran";"جرثقیل";"кран"')
  await user.click(screen.getByRole('button', { name: 'Preview' }))
  expect(await screen.findByText('0 ok · 0 duplicates · 1 invalid')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Persian, line 1'), 'جرثقیل')
  expect(await screen.findByText('1 ok · 0 duplicates · 0 invalid')).toBeInTheDocument()
})
