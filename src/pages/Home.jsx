import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import defaultSeasons from '../data/seasonHistory'
import MatchCard from '../components/MatchCard'
import { computePointsTable, getTeams, readStorage } from '../utils/storage'
import { getOverallPlayerStats, getSeasonPlayerStats } from '../utils/updatePlayerStats'

function Home() {
  const navigate = useNavigate()
  const [quickTeam, setQuickTeam] = useState('')

  const season = localStorage.getItem('currentSeason') || 13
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

  const tableLeader = teams[0]
  const recentMatches = matches.slice(-3).reverse()

  return (
    <div className="home-page">
      <div className="rcg-hero">
        <div>
          <span className="rcg-live-pill">SEASON {season} · 5-OVER LEAGUE</span>
          <h1>🏏 RCG League Management System</h1>
          <p className="page-subtitle">
            Official Match Center · Season 1–{season} Career Records · Live Standings &amp; Bonus Scaling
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

          <button onClick={() => navigate('/add-match')}>+ Add Live Match</button>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="record-card">
          <h2>🏆 Current Season</h2>
          <p className="hero-metric">{season}</p>
        </div>

        <div className="record-card">
          <h2>👑 Defending Champion</h2>
          <p className="hero-metric">{lastSeason?.champion || '-'}</p>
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
          <h2>🥇 Table Topper</h2>
          <p>{tableLeader?.shortName || '-'}</p>
          <p className="hero-metric">{tableLeader?.points || 0} Pts</p>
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
