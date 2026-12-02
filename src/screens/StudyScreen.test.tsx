import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { resetDb } from '../db/db'
import { addNote, createDeck } from '../db/repo'
import StudyScreen from './StudyScreen'

beforeEach(resetDb)

test('show answer, rate with keys, then undo', async () => {
  const deck = await createDeck('W')
  await addNote(deck.id, { german: 'die Zange', persian: 'انبردست', russian: 'клещи', example: 'Die Zange hängt.' })
  render(
    <MemoryRouter initialEntries={[`/study/${deck.id}`]}>
      <Routes>
        <Route path="/study/:deckId" element={<StudyScreen />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(await screen.findByText('die Zange')).toBeInTheDocument()
  expect(screen.queryByText('انبردست')).toBeNull()
  await userEvent.keyboard(' ')
  expect(await screen.findByText('انبردست')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Again/ })).toBeInTheDocument()
  await userEvent.keyboard('4')
  expect(await screen.findByText(/Done for today/)).toBeInTheDocument()
  await userEvent.keyboard('{Control>}z{/Control}')
  expect(await screen.findByText('die Zange')).toBeInTheDocument()
})
