import { NavLink } from 'react-router-dom'

function Navbar() {
  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/add-match', label: 'Live / Add Match' },
    { to: '/matches', label: 'Matches' },
    { to: '/pointstable', label: 'Points Table' },
    { to: '/teams', label: 'Teams' },
    { to: '/players', label: 'Players' },
    { to: '/rankings', label: 'Rankings' },
    { to: '/records', label: 'Records' },
    { to: '/playoffs', label: 'Playoffs' },
    { to: '/history', label: 'History' },
    { to: '/halloffame', label: 'Hall Of Fame' },
    { to: '/seasonmanagement', label: 'Season & Bonus' },
    { to: '/squadmanagement', label: 'Squads' },
    { to: '/archive', label: 'Archive' },
  ]

  return (
    <nav className="navbar">
      <div className="nav-brand">
        <span className="brand-badge">RCG</span>
        <h1 className="logo">🏏 RCG Live Scoring</h1>
      </div>

      <ul className="nav-links">
        {navItems.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => (isActive ? 'nav-active' : '')}
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default Navbar
