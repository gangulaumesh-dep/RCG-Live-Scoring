import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getPlayers } from '../utils/storage'
import {
  createEmptyStat,
  getOverallPlayerStats,
  getSeasonPlayerStats,
} from '../utils/updatePlayerStats'

function StatPanel({ title, stat }) {
  return (
    <div className="record-card rcg-profile-panel">
      <h2>{title}</h2>

      <div className="rcg-stat-grid profile-grid">
        <div className="stat-cell">
          <span>Matches</span>
          <strong>{stat.matches || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>Runs</span>
          <strong>{stat.runs || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>Highest</span>
          <strong>{stat.highestScoreDisplay || stat.highestScore || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>Bat Avg</span>
          <strong>{stat.average || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>Strike Rate</span>
          <strong>{stat.strikeRate || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>100s / 50s</span>
          <strong>
            {stat.hundreds || 0} / {stat.fifties || 0}
          </strong>
        </div>
        <div className="stat-cell">
          <span>Wickets</span>
          <strong>{stat.wickets || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>Best Bowl</span>
          <strong>{stat.bestFigures || '0/0'}</strong>
        </div>
        <div className="stat-cell">
          <span>Economy</span>
          <strong>{stat.economy || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>Bowl Avg</span>
          <strong>{stat.bowlAverage || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>3W Hauls</span>
          <strong>{stat.threeWickets || 0}</strong>
        </div>
        <div className="stat-cell">
          <span>5W Hauls</span>
          <strong>{stat.fiveWickets || 0}</strong>
        </div>
      </div>
    </div>
  )
}

function PlayerDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState('both')

  const players = getPlayers()
  const player = players.find((p) => p.id === Number(id))

  const overallMap = getOverallPlayerStats()
  const seasonMap = getSeasonPlayerStats()

  if (!player) {
    return <h2>Player Not Found</h2>
  }

  const overallStat = overallMap[player.name] || createEmptyStat()
  const rawSeasonStat = seasonMap[player.name] || createEmptyStat()
  const seasonStat = {
    ...rawSeasonStat,
    average:
      rawSeasonStat.matches > 0
        ? Number((rawSeasonStat.runs / rawSeasonStat.matches).toFixed(2))
        : 0,
    strikeRate:
      rawSeasonStat.balls > 0
        ? Number(((rawSeasonStat.runs / rawSeasonStat.balls) * 100).toFixed(2))
        : 0,
    economy:
      rawSeasonStat.overs > 0
        ? Number((rawSeasonStat.runsConceded / rawSeasonStat.overs).toFixed(2))
        : 0,
    bowlAverage:
      rawSeasonStat.wickets > 0
        ? Number((rawSeasonStat.runsConceded / rawSeasonStat.wickets).toFixed(2))
        : 0,
  }

  return (
    <div className="team-details">
      <div className="rcg-profile-header">
        <div>
          <h1>{player.name}</h1>
          <p className="rcg-sub">
            <span className="team-pill">{player.team}</span>
            <span className={`role-badge ${player.role}`}>{player.role}</span>
          </p>
        </div>

        <div className="rcg-filter-bar">
          <select
            value={player.id}
            onChange={(e) => navigate(`/players/${e.target.value}`)}
          >
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.team})
              </option>
            ))}
          </select>

          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value)}
          >
            <option value="both">View: Overall + Current Season</option>
            <option value="overall">View: Overall Career (From S1)</option>
            <option value="season">View: Current Season Only</option>
          </select>
        </div>
      </div>

      <div className="rcg-profile-panels">
        {(viewMode === 'both' || viewMode === 'overall') && (
          <StatPanel title="🌍 Overall Career Stats (From Season 1)" stat={overallStat} />
        )}

        {(viewMode === 'both' || viewMode === 'season') && (
          <StatPanel title="🔥 Current Season Stats" stat={seasonStat} />
        )}
      </div>
    </div>
  )
}

export default PlayerDetails
