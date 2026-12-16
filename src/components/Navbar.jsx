import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { DEFAULT_SEASON } from '../utils/storage'

const NAV_GROUPS = [
  {
    id: 'match',
    label: '🏏 Match Center',
    items: [
      { to: '/add-match', label: '⚡ Live / Add / Scan Match' },
      { to: '/matches', label: '🏏 Season Matches & Sim' },
      { to: '/archive', label: '📜 Match Archive' },
    ],
  },
  {
    id: 'tournament',
    label: '🏆 Tournament',
    items: [
      { to: '/pointstable', label: '📊 Points Table' },
      { to: '/playoffs', label: '🏆 Playoffs & 4-Inn Final' },
    ],
  },
  {
    id: 'auction',
    label: '🔨 Auction & Squads',
    items: [
      { to: '/auction', label: '🔨 S14 Mega Auction' },
      { to: '/squadmanagement', label: '👥 Squads & Releases' },
      { to: '/teams', label: '🛡️ Teams Overview' },
    ],
  },
  {
    id: 'stats',
    label: '📊 Stats & Legacy',
    items: [
      { to: '/players', label: '👤 Players (From S1)' },
      { to: '/rankings', label: '🏅 Player Rankings' },
      { to: '/records', label: '📈 Records Center' },
      { to: '/history', label: '🏛️ History (S1–S13)' },
      { to: '/halloffame', label: '👑 Hall Of Fame' },
      { to: '/seasonmanagement', label: '⚙️ Season & Bonus' },
    ],
  },
]

function Navbar() {
  const navigate = useNavigate()
  const [openMenu, setOpenMenu] = useState('')
  const season = localStorage.getItem('currentSeason') || DEFAULT_SEASON

  const handleNavigate = (to) => {
    setOpenMenu('')
    navigate(to)
  }

  return (
    <>
      <nav className="navbar wcc-navbar">
        <div className="wcc-top-row">
          <div className="nav-brand" onClick={() => handleNavigate('/')} style={{ cursor: 'pointer' }}>
            <span className="brand-badge">RCG</span>
            <h1 className="logo">🏏 RCG Cricket</h1>
            <span className="mode-chip">Season {season}</span>
          </div>

          <div className="wcc-nav-groups">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `wcc-nav-btn ${isActive ? 'active' : ''}`}
              onClick={() => setOpenMenu('')}
            >
              🏠 Hub
            </NavLink>

            {NAV_GROUPS.map((group) => (
              <div key={group.id} className="wcc-dropdown-wrap">
                <button
                  type="button"
                  className={`wcc-nav-btn ${openMenu === group.id ? 'active' : ''}`}
                  onClick={() => setOpenMenu(openMenu === group.id ? '' : group.id)}
                >
                  {group.label} ▾
                </button>

                {openMenu === group.id && (
                  <div className="wcc-dropdown-menu">
                    {group.items.map((item) => (
                      <button
                        key={item.to}
                        type="button"
                        className="wcc-dropdown-item"
                        onClick={() => handleNavigate(item.to)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <select
            aria-label="Quick Navigate"
            className="wcc-quick-jump"
            value=""
            onChange={(e) => {
              if (e.target.value) handleNavigate(e.target.value)
            }}
          >
            <option value="">Quick Go To...</option>
            <option value="/">🏠 Home Hub</option>
            {NAV_GROUPS.flatMap((g) => g.items).map((item) => (
              <option key={item.to} value={item.to}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </nav>

      {/* Mobile WCC-style Bottom Dock */}
      <div className="wcc-mobile-dock">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'dock-active' : '')}>
          <span>🏠</span>
          <small>Hub</small>
        </NavLink>
        <NavLink to="/matches" className={({ isActive }) => (isActive ? 'dock-active' : '')}>
          <span>🏏</span>
          <small>Matches</small>
        </NavLink>
        <NavLink to="/pointstable" className={({ isActive }) => (isActive ? 'dock-active' : '')}>
          <span>🏆</span>
          <small>Table</small>
        </NavLink>
        <NavLink to="/auction" className={({ isActive }) => (isActive ? 'dock-active' : '')}>
          <span>🔨</span>
          <small>Auction</small>
        </NavLink>
        <NavLink to="/players" className={({ isActive }) => (isActive ? 'dock-active' : '')}>
          <span>📊</span>
          <small>Stats</small>
        </NavLink>
      </div>
    </>
  )
}

export default Navbar
