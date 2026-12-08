import { Link } from 'react-router-dom'
import { getPlayers, getTeamTheme } from '../utils/storage'

function TeamCard({ team }) {
  const players = getPlayers()
  const squadSize = players.filter(
    (player) => player.team === team.shortName
  ).length
  const theme = getTeamTheme(team.shortName)

  return (
    <Link
      to={`/teams/${team.shortName}`}
      style={{ textDecoration: 'none', color: 'inherit' }}
    >
      <div
        className="team-card rcg-card"
        style={{
          borderLeftColor: theme.primary,
          boxShadow: `0 10px 26px ${theme.soft}`,
        }}
      >
        <div className="rcg-card-top">
          <div>
            <h2 style={{ color: theme.primary }}>🏏 {team.shortName}</h2>
            <h3>{team.name}</h3>
          </div>
          <span
            className="mode-chip"
            style={{ borderColor: theme.primary, color: theme.primary, background: theme.soft }}
          >
            {squadSize} Players
          </span>
        </div>

        <p className="rcg-captain-line">
          👑 <strong>Captain:</strong> {team.captain}
        </p>

        <div className="rcg-stat-grid">
          <div className="stat-cell">
            <span>M</span>
            <strong>{team.matches}</strong>
          </div>
          <div className="stat-cell">
            <span>W</span>
            <strong>{team.wins}</strong>
          </div>
          <div className="stat-cell">
            <span>L</span>
            <strong>{team.losses}</strong>
          </div>
          <div className="stat-cell">
            <span>Pts</span>
            <strong>{team.points}</strong>
          </div>
          <div className="stat-cell wide">
            <span>NRR</span>
            <strong className={Number(team.nrr) >= 0 ? 'pos-nrr' : 'neg-nrr'}>
              {Number(team.nrr) >= 0 ? `+${team.nrr}` : team.nrr}
            </strong>
          </div>
        </div>

        <button className="team-btn">View Squad &amp; Season Stats →</button>
      </div>
    </Link>
  )
}

export default TeamCard
