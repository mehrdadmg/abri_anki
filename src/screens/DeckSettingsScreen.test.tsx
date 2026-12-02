import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db, resetDb } from '../db/db'
import { createDeck } from '../db/repo'
import DeckSettingsScreen from './DeckSettingsScreen'

beforeEach(resetDb)

test('typing a daily limit saves exactly what was typed', async () => {
  const deck = await createDeck('W')
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[`/deck/${deck.id}/settings`]}>
      <Routes>
        <Route path="/deck/:deckId/settings" element={<DeckSettingsScreen />} />
      </Routes>
    </MemoryRouter>,
  )
  const input = await screen.findByLabelText('New cards per day')
  await user.tripleClick(input)
  await user.keyboard('15')
  await user.tab()
  await vi.waitFor(async () => expect((await db.decks.get(deck.id))!.settings.newPerDay).toBe(15))
  expect(input).toHaveValue(15)
})
