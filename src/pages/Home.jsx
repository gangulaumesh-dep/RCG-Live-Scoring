import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import defaultSeasons from '../data/seasonHistory'
import MatchCard from '../components/MatchCard'
import { computePointsTable, DEFAULT_SEASON, getTeams, readStorage } from '../utils/storage'
import { getOverallPlayerStats, getSeasonPlayerStats } from '../utils/updatePlayerStats'

function Home() {
  const navigate = useNavigate()
  const [quickTeam, setQuickTeam] = useState('')

  const season = localStorage.getItem('currentSeason') || DEFAULT_SEASON
  const savedHistory = readStorage('seasonHistory', [])
  const allHistory = [...defaultSeasons, ...savedHistory]
  const lastSeason = allHistory[allHistory.length - 1]

  const seasonStats = getSeasonPlayerStats()
  const overallStats = getOverallPlayerStats()
  const matches = readStorage('matches', [])
  const teams = computePointsTable(getTeams(), matches)

  const seasonPlayers = Object.entries(seasonStats).map(([name, data]) => ({
    name,
    ...data,
  }))
  const overallPlayers = Object.entries(overallStats).map(([name, data]) => ({
    name,
    ...data,
  }))

  const orangeCap = [...seasonPlayers]
    .filter((p) => (p.runs || 0) > 0)
    .sort((a, b) => (b.runs || 0) - (a.runs || 0))[0]

  const purpleCap = [...seasonPlayers]
    .filter((p) => (p.wickets || 0) > 0)
    .sort((a, b) => (b.wickets || 0) - (a.wickets || 0))[0]

  const careerRunLeader = [...overallPlayers].sort(
    (a, b) => (b.runs || 0) - (a.runs || 0)
  )[0]

  const careerWicketLeader = [...overallPlayers].sort(
    (a, b) => (b.wickets || 0) - (a.wickets || 0)
  )[0]

  const recentMatches = matches.slice(-3).reverse()

  const wccModes = [
    {
      to: '/add-match',
      icon: '🏏',
      title: 'Match Center',
      desc: 'Add, scan scorebook photo, or simulate 5-over league matches',
      tag: 'LIVE SCORING',
      accent: '#fbbf24',
    },
    {
      to: '/auction',
      icon: '🔨',
      title: 'Season 14 Mega Auction',
      desc: 'IPL-style ₹120 Cr purse, rating retentions, RTM & AI bidding',
      tag: 'MEGA AUCTION',
      accent: '#f97316',
    },
    {
      to: '/pointstable',
      icon: '🏆',
      title: 'Tournament & Playoffs',
      desc: 'Points Table, NRR, E1–E3, Q1–Q2 & 4-Innings Grand Final',
      tag: 'ROAD TO FINAL',
      accent: '#10b981',
    },
    {
      to: '/teams',
      icon: '🛡️',
      title: 'Teams & Releases',
      desc: 'Present season squad stats & rating-based release advisor',
      tag: '10 FRANCHISES',
      accent: '#38bdf8',
    },
    {
      to: '/players',
      icon: '📊',
      title: 'Players & Rankings',
      desc: 'From Season 1 career stats, #1 All-Rounder & Records',
      tag: '180 PLAYERS',
      accent: '#8b5cf6',
    },
    {
      to: '/seasonmanagement',
      icon: '⚙️',
      title: 'Season, Bonus & Legacy',
      desc: '5-Over Bonus Runs/Wickets (max 1000R/30W), S1–S13 History & HoF',
      tag: 'COMMISSIONER',
      accent: '#ec4899',
    },
  ]

  return (
    <div className="home-page">
      <div className="rcg-hero">
        <div>
          <span className="rcg-live-pill">SEASON {season} · MEGA AUCTION &amp; 5-OVER LEAGUE</span>
          <h1>🏏 RCG Cricket Championship</h1>
          <p className="page-subtitle">
            Defending Champion: <strong>{lastSeason?.champion || 'RES'}</strong> · Captain:{' '}
            <strong>{lastSeason?.captain || 'Umesh Jadeja'}</strong> · S13 POTT:{' '}
            <strong>{lastSeason?.potm || 'T. Head'}</strong>
          </p>
        </div>

        <div className="rcg-filter-bar">
          <select
            value={quickTeam}
            onChange={(e) => {
              const val = e.target.value
              setQuickTeam(val)
              if (val) navigate(`/teams/${val}`)
            }}
          >
            <option value="">Jump to Team Squad...</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <button onClick={() => navigate('/auction')}>🔨 Open S14 Mega Auction</button>
          <button onClick={() => navigate('/add-match')}>+ Play / Sim Match</button>
        </div>
      </div>

      {/* WCC-Style Game Mode Hub */}
      <h2>🎮 Game Modes</h2>
      <div className="wcc-lobby-grid">
        {wccModes.map((mode) => (
          <Link key={mode.to} to={mode.to} className="wcc-mode-tile" style={{ borderTopColor: mode.accent }}>
            <div className="wcc-tile-head">
              <span className="wcc-tile-icon">{mode.icon}</span>
              <span className="mode-chip" style={{ borderColor: mode.accent, color: mode.accent }}>
                {mode.tag}
              </span>
            </div>
            <h3>{mode.title}</h3>
            <p>{mode.desc}</p>
          </Link>
        ))}
      </div>

      <h2 style={{ marginTop: 26 }}>📈 Live Season {season} &amp; All-Time Snapshot</h2>
      <div className="dashboard-grid">
        <div className="record-card">
          <h2>🏆 Current Season</h2>
          <p className="hero-metric">{season}</p>
        </div>

        <div className="record-card">
          <h2>👑 Defending Champion</h2>
          <p className="hero-metric">{lastSeason?.champion || 'RES'}</p>
        </div>

        <div className="record-card">
          <h2>🟠 Orange Cap (S{season})</h2>
          <p>{orangeCap?.name || '-'}</p>
          <p className="hero-metric">{orangeCap?.runs || 0} Runs</p>
        </div>

        <div className="record-card">
          <h2>🟣 Purple Cap (S{season})</h2>
          <p>{purpleCap?.name || '-'}</p>
          <p className="hero-metric">{purpleCap?.wickets || 0} Wickets</p>
        </div>

        <div className="record-card">
          <h2>📊 Matches Played</h2>
          <p className="hero-metric">{matches.length}</p>
        </div>

        <div className="record-card">
          <h2>🌍 All-Time Runs Leader</h2>
          <p>{careerRunLeader?.name || '-'}</p>
          <p className="hero-metric">{careerRunLeader?.runs || 0} Runs</p>
        </div>

        <div className="record-card">
          <h2>🎯 All-Time Wickets Leader</h2>
          <p>{careerWicketLeader?.name || '-'}</p>
          <p className="hero-metric">{careerWicketLeader?.wickets || 0} Wkts</p>
        </div>
      </div>

      {recentMatches.length > 0 && (
        <div className="home-recent">
          <h2>⚡ Recent Matches</h2>
          <div className="rcg-match-grid">
            {recentMatches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default Home
