import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getPlayers, getTeams } from '../utils/storage'
import { getOverallPlayerStats, getSeasonPlayerStats } from '../utils/updatePlayerStats'

function Rankings() {
  const [scope, setScope] = useState('overall')
  const [teamFilter, setTeamFilter] = useState('')
  const [category, setCategory] = useState('all')

  const teams = getTeams()
  const playersMeta = getPlayers()
  const stats = scope === 'overall' ? getOverallPlayerStats() : getSeasonPlayerStats()

  const getMeta = (name) => playersMeta.find((p) => p.name === name)

  const players = Object.entries(stats)
    .map(([name, data]) => {
      const meta = getMeta(name)
      return {
        id: meta?.id,
        team: meta?.team || '-',
        role: meta?.role || '-',
        name,
        ...data,
      }
    })
    .filter((p) => teamFilter === '' || p.team === teamFilter)

  const battingRankings = [...players]
    .map((player) => ({
      ...player,
      points:
        (player.runs || 0) * 2 +
        (player.fifties || 0) * 25 +
        (player.hundreds || 0) * 50,
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 15)

  const bowlingRankings = [...players]
    .map((player) => ({
      ...player,
      points:
        (player.wickets || 0) * 20 +
        (player.threeWickets || 0) * 30 +
        (player.fiveWickets || 0) * 50,
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 15)

  // All-Rounder Rankings (true dual-skill all-rounders: must have both runs & wickets)
  const allRounderRankings = [...players]
    .filter(
      (player) =>
        ['AR', 'FAR', 'SAR'].includes(player.role) &&
        (player.runs || 0) > 0 &&
        (player.wickets || 0) > 0
    )
    .map((player) => ({
      ...player,
      points:
        (player.runs || 0) * 2 +
        (player.wickets || 0) * 20 +
        (player.fifties || 0) * 25 +
        (player.hundreds || 0) * 50 +
        (player.threeWickets || 0) * 30 +
        (player.fiveWickets || 0) * 50,
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 15)

  const topRuns = [...players]
    .sort((a, b) => (b.runs || 0) - (a.runs || 0))
    .slice(0, 15)

  const topWickets = [...players]
    .sort((a, b) => (b.wickets || 0) - (a.wickets || 0))
    .slice(0, 15)

  const renderRows = (list, valueFn) =>
    list.map((player, index) => (
      <p key={player.name} className="rcg-rank-row">
        <span>
          {index === 0 && '🥇 '}
          {index === 1 && '🥈 '}
          {index === 2 && '🥉 '}
          {index + 1}.{' '}
          {player.id ? (
            <Link to={`/players/${player.id}`} className="table-link">
              {player.name}
            </Link>
          ) : (
            player.name
          )}{' '}
          <small className="muted-team">({player.team})</small>
        </span>
        <strong>{valueFn(player)}</strong>
      </p>
    ))

  return (
    <div className="rankings-page">
      <h1>🏆 RCG Player Rankings</h1>
      <p className="page-subtitle">
        {scope === 'overall'
          ? 'Overall Career Rankings (From Season 1)'
          : 'Current Season Rankings'}
      </p>

      <div className="rcg-filter-bar centered">
        <select value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="overall">Scope: Overall Career (From S1)</option>
          <option value="season">Scope: Current Season</option>
        </select>

        <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
          <option value="">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.shortName}>
              {t.shortName} - {t.name}
            </option>
          ))}
        </select>

        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">Category: All Rankings</option>
          <option value="batting">Batting Rankings</option>
          <option value="bowling">Bowling Rankings</option>
          <option value="allrounder">All-Rounder Rankings</option>
          <option value="runs">Top Run Scorers</option>
          <option value="wickets">Top Wicket Takers</option>
        </select>
      </div>

      {players.length === 0 ? (
        <p>No player statistics recorded for this filter yet.</p>
      ) : (
        <div className="rankings-grid">
          {(category === 'all' || category === 'batting') && (
            <div className="ranking-card">
              <h2>🏏 Batting Rankings</h2>
              {renderRows(battingRankings, (p) => `${p.points} Pts`)}
            </div>
          )}

          {(category === 'all' || category === 'bowling') && (
            <div className="ranking-card">
              <h2>🎯 Bowling Rankings</h2>
              {renderRows(bowlingRankings, (p) => `${p.points} Pts`)}
            </div>
          )}

          {(category === 'all' || category === 'allrounder') && (
            <div className="ranking-card">
              <h2>⚡ All-Rounder Rankings</h2>
              {renderRows(allRounderRankings, (p) => `${p.points} Pts`)}
            </div>
          )}

          {(category === 'all' || category === 'runs') && (
            <div className="ranking-card">
              <h2>🔥 Top Run Scorers</h2>
              {renderRows(topRuns, (p) => `${p.runs || 0} Runs`)}
            </div>
          )}

          {(category === 'all' || category === 'wickets') && (
            <div className="ranking-card">
              <h2>🎯 Top Wicket Takers</h2>
              {renderRows(topWickets, (p) => `${p.wickets || 0} Wkts`)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default Rankings
