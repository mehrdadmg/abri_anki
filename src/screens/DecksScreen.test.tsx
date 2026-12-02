import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { resetDb } from '../db/db'
import DecksScreen from './DecksScreen'

beforeEach(resetDb)

test('shows empty state, then creates a deck', async () => {
  render(
    <MemoryRouter>
      <DecksScreen />
    </MemoryRouter>,
  )
  expect(await screen.findByText(/No decks yet/)).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('New deck'), 'Workshop')
  await userEvent.click(screen.getByRole('button', { name: 'Create' }))
  expect(await screen.findByText('Workshop')).toBeInTheDocument()
  expect(
    await screen.findByText((_, el) => el?.className === 'counts' && el.textContent === '0 new · 0 due'),
  ).toBeInTheDocument()
})
