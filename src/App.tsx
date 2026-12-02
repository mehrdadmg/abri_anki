import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import ReloadPrompt from './components/ReloadPrompt'
import { useApplyAppSettings } from './hooks'
import AddScreen from './screens/AddScreen'
import BrowseScreen from './screens/BrowseScreen'
import SettingsScreen from './screens/SettingsScreen'
import StatsScreen from './screens/StatsScreen'
import DeckSettingsScreen from './screens/DeckSettingsScreen'
import DecksScreen from './screens/DecksScreen'
import StudyScreen from './screens/StudyScreen'

const NAV = [
  { to: '/', label: 'Decks', icon: '🗂' },
  { to: '/add', label: 'Add', icon: '＋' },
  { to: '/browse', label: 'Browse', icon: '🔍' },
  { to: '/stats', label: 'Stats', icon: '📊' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
]

function NavLinks() {
  return (
    <>
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'}>
          <span className="nav-icon" aria-hidden>
            {n.icon}
          </span>
          {n.label}
        </NavLink>
      ))}
    </>
  )
}

export default function App() {
  useApplyAppSettings()
  return (
    <HashRouter>
      <div className="app">
        <header className="topbar">
          <NavLink to="/" className="brand">
            My Anki
          </NavLink>
          <nav className="nav" aria-label="Main">
            <NavLinks />
          </nav>
        </header>
        <main className="main">
          <Routes>
            <Route path="/" element={<DecksScreen />} />
            <Route path="/deck/:deckId/settings" element={<DeckSettingsScreen />} />
            <Route path="/study/:deckId" element={<StudyScreen />} />
            <Route path="/add" element={<AddScreen />} />
            <Route path="/browse" element={<BrowseScreen />} />
            <Route path="/stats" element={<StatsScreen />} />
            <Route path="/settings" element={<SettingsScreen />} />
          </Routes>
        </main>
        <nav className="nav bottom-nav" aria-label="Main">
          <NavLinks />
        </nav>
        <ReloadPrompt />
      </div>
    </HashRouter>
  )
}
