import { Link } from 'react-router-dom'
import { getTeamTheme } from '../utils/storage'

function PlayerCard({ player, stats, modeLabel = 'Overall (S1+)' }) {
  const s = stats || {
    matches: 0,
    runs: 0,
    wickets: 0,
    average: 0,
    strikeRate: 0,
    highestScoreDisplay: '0',
    bestFigures: '0/0',
    economy: 0,
  }
  const theme = getTeamTheme(player.team)

  return (
    <Link
      to={`/players/${player.id}`}
      style={{ textDecoration: 'none', color: 'inherit' }}
    >
      <div
        className="player-card rcg-card"
        style={{ borderLeftColor: theme.primary }}
      >
        <div className="rcg-card-top">
          <div>
            <h2>{player.name}</h2>
            <p className="rcg-sub">
              <span
                className="team-pill small"
                style={{ borderColor: theme.primary, color: theme.primary, background: theme.soft }}
              >
                {player.team}
              </span>
              <span className={`role-badge ${player.role}`}>{player.role}</span>
            </p>
          </div>
          <span className="mode-chip">{modeLabel}</span>
        </div>

        <div className="rcg-stat-grid">
          <div className="stat-cell">
            <span>M</span>
            <strong>{s.matches || 0}</strong>
          </div>
          <div className="stat-cell">
            <span>Runs</span>
            <strong>{s.runs || 0}</strong>
          </div>
          <div className="stat-cell">
            <span>Avg</span>
            <strong>{s.average || 0}</strong>
          </div>
          <div className="stat-cell">
            <span>SR</span>
            <strong>{s.strikeRate || 0}</strong>
          </div>
          <div className="stat-cell">
            <span>Wkts</span>
            <strong>{s.wickets || 0}</strong>
          </div>
          <div className="stat-cell">
            <span>Best</span>
            <strong>{s.bestFigures || '0/0'}</strong>
          </div>
        </div>

        <button className="player-btn">View Full Profile →</button>
      </div>
    </Link>
  )
}

export default PlayerCard
