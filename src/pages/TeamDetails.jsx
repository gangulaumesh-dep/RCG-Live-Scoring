import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  computePointsTable,
  getPlayers,
  getRoleCategory,
  getTeams,
  getTeamTheme,
  readStorage,
} from '../utils/storage'
import {
  createEmptyStat,
  getOverallPlayerStats,
  getSeasonPlayerStats,
} from '../utils/updatePlayerStats'

function TeamDetails() {
  const { shortName } = useParams()
  const navigate = useNavigate()

  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statsView, setStatsView] = useState('season')
  const [sortBy, setSortBy] = useState('runs')

  const teams = computePointsTable(getTeams(), readStorage('matches', []))
  const players = getPlayers()
  const seasonStats = getSeasonPlayerStats()
  const overallStats = getOverallPlayerStats()

  const team = teams.find((t) => t.shortName === shortName)
  const squad = players.filter((p) => p.team === shortName)

  if (!team) {
    return <h2>Team Not Found</h2>
  }

  const theme = getTeamTheme(team.shortName)

  const activeStatsMap = statsView === 'season' ? seasonStats : overallStats

  const getPlayerStat = (name) => {
    const raw = activeStatsMap[name] || createEmptyStat()
    return {
      ...raw,
      average:
        statsView === 'overall'
          ? raw.average || 0
          : raw.matches > 0
            ? Number((raw.runs / raw.matches).toFixed(2))
            : 0,
      strikeRate:
        statsView === 'overall'
          ? raw.strikeRate || 0
          : raw.balls > 0
            ? Number(((raw.runs / raw.balls) * 100).toFixed(2))
            : 0,
      economy:
        statsView === 'overall'
          ? raw.economy || 0
          : raw.overs > 0
            ? Number((raw.runsConceded / raw.overs).toFixed(2))
            : 0,
    }
  }

  const filteredSquad = squad
    .filter((p) => {
      if (roleFilter === 'ALL') return true
      return getRoleCategory(p.role) === roleFilter
    })
    .sort((a, b) => {
      const sa = getPlayerStat(a.name)
      const sb = getPlayerStat(b.name)
      if (sortBy === 'runs') return (sb.runs || 0) - (sa.runs || 0)
      if (sortBy === 'wickets') return (sb.wickets || 0) - (sa.wickets || 0)
      if (sortBy === 'matches') return (sb.matches || 0) - (sa.matches || 0)
      return a.name.localeCompare(b.name)
    })

  return (
    <div className="team-details">
      <div
        className="rcg-profile-header record-card"
        style={{
          borderLeftColor: theme.primary,
          boxShadow: `0 12px 30px ${theme.soft}`,
        }}
      >
        <div>
          <h1
            style={{
              background: 'none',
              WebkitTextFillColor: theme.primary,
              color: theme.primary,
            }}
          >
            🏏 {team.name} ({team.shortName})
          </h1>
          <p className="rcg-sub">
            👑 Captain: <strong>{team.captain}</strong> · 👥 Squad: {squad.length} Players ·
            🏆 Pts: <strong>{team.points}</strong> · NRR:{' '}
            <strong className={Number(team.nrr) >= 0 ? 'pos-nrr' : 'neg-nrr'}>
              {Number(team.nrr) >= 0 ? `+${team.nrr}` : team.nrr}
            </strong>
          </p>
        </div>

        <div className="rcg-filter-bar">
          <select
            value={shortName}
            onChange={(e) => navigate(`/teams/${e.target.value}`)}
          >
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <select
            value={statsView}
            onChange={(e) => setStatsView(e.target.value)}
          >
            <option value="season">Stats: Present Season</option>
            <option value="overall">Stats: Overall Career (From S1)</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="ALL">All Roles ({squad.length})</option>
            <option value="Batsman">Batsmen</option>
            <option value="Wicketkeeper">Wicketkeepers</option>
            <option value="All-Rounder">All-Rounders</option>
            <option value="Bowler">Bowlers</option>
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="runs">Sort: Runs</option>
            <option value="wickets">Sort: Wickets</option>
            <option value="matches">Sort: Matches</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>
      </div>

      <p className="page-subtitle">
        {statsView === 'season'
          ? 'Showing Present Season Squad Stats'
          : 'Showing Overall Career Squad Stats (From Season 1)'}
      </p>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Player</th>
              <th>Role</th>
              <th>M</th>
              <th>Runs</th>
              <th>HS</th>
              <th>Avg</th>
              <th>SR</th>
              <th>Wkts</th>
              <th>Best</th>
              <th>Econ</th>
            </tr>
          </thead>
          <tbody>
            {filteredSquad.map((player) => {
              const s = getPlayerStat(player.name)
              return (
                <tr key={player.id}>
                  <td>
                    <Link to={`/players/${player.id}`} className="table-link">
                      {player.name}
                    </Link>
                  </td>
                  <td>
                    <span className={`role-badge ${player.role}`}>
                      {player.role}
                    </span>
                  </td>
                  <td>{s.matches || 0}</td>
                  <td>
                    <strong>{s.runs || 0}</strong>
                  </td>
                  <td>{s.highestScoreDisplay || s.highestScore || 0}</td>
                  <td>{s.average || 0}</td>
                  <td>{s.strikeRate || 0}</td>
                  <td>
                    <strong>{s.wickets || 0}</strong>
                  </td>
                  <td>{s.bestFigures || '0/0'}</td>
                  <td>{s.economy || 0}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default TeamDetails
