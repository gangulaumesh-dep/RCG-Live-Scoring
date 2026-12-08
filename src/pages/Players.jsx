import { useState } from 'react'
import PlayerCard from '../components/PlayerCard'
import { getPlayers, getTeams } from '../utils/storage'
import { getOverallPlayerStats, getSeasonPlayerStats } from '../utils/updatePlayerStats'

function Players() {
  const [search, setSearch] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statsMode, setStatsMode] = useState('overall')
  const [sortBy, setSortBy] = useState('runs')

  const players = getPlayers()
  const teams = getTeams()
  const overallStats = getOverallPlayerStats()
  const seasonStats = getSeasonPlayerStats()

  const activeStatsMap = statsMode === 'overall' ? overallStats : seasonStats

  const roles = Array.from(new Set(players.map((p) => p.role)))

  const filteredPlayers = players
    .filter((player) => {
      const matchName = player.name
        .toLowerCase()
        .includes(search.toLowerCase())
      const matchTeam = teamFilter === '' || player.team === teamFilter
      const matchRole = roleFilter === '' || player.role === roleFilter
      return matchName && matchTeam && matchRole
    })
    .sort((a, b) => {
      const sa = activeStatsMap[a.name] || {}
      const sb = activeStatsMap[b.name] || {}
      if (sortBy === 'runs') return (sb.runs || 0) - (sa.runs || 0)
      if (sortBy === 'wickets') return (sb.wickets || 0) - (sa.wickets || 0)
      if (sortBy === 'matches') return (sb.matches || 0) - (sa.matches || 0)
      if (sortBy === 'average') return (sb.average || 0) - (sa.average || 0)
      if (sortBy === 'strikeRate') return (sb.strikeRate || 0) - (sa.strikeRate || 0)
      if (sortBy === 'highestScore') return (sb.highestScore || 0) - (sa.highestScore || 0)
      return a.name.localeCompare(b.name)
    })

  return (
    <div className="players-page">
      <h1>🏏 RCG Players Directory</h1>
      <p className="page-subtitle">
        {statsMode === 'overall'
          ? 'Showing Overall Career Stats (From Season 1)'
          : 'Showing Current Season Stats'}
      </p>

      <div className="player-filters rcg-filter-bar">
        <input
          type="text"
          placeholder="🔍 Search Player..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select value={statsMode} onChange={(e) => setStatsMode(e.target.value)}>
          <option value="overall">Overall Stats (From S1)</option>
          <option value="season">Current Season Stats</option>
        </select>

        <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
          <option value="">All Teams</option>
          {teams.map((team) => (
            <option key={team.id} value={team.shortName}>
              {team.shortName} - {team.name}
            </option>
          ))}
        </select>

        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          {roles.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>

        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="runs">Sort: Most Runs</option>
          <option value="wickets">Sort: Most Wickets</option>
          <option value="matches">Sort: Most Matches</option>
          <option value="highestScore">Sort: Highest Score</option>
          <option value="average">Sort: Batting Average</option>
          <option value="strikeRate">Sort: Strike Rate</option>
          <option value="name">Sort: Name (A-Z)</option>
        </select>
      </div>

      <h3>👥 Showing {filteredPlayers.length} Players</h3>

      <div className="players">
        {filteredPlayers.map((player) => (
          <PlayerCard
            key={player.id}
            player={player}
            stats={activeStatsMap[player.name]}
            modeLabel={statsMode === 'overall' ? 'Overall (S1+)' : 'Season'}
          />
        ))}
      </div>
    </div>
  )
}

export default Players
