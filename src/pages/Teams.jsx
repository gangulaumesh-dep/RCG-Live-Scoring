import TeamCard from '../components/TeamCard'
import { computePointsTable, getTeams, readStorage } from '../utils/storage'

function Teams() {
  const teams = computePointsTable(getTeams(), readStorage('matches', []))

  return (
    <div className="teams-page">
      <h1>🏏 RCG Teams</h1>

      <div className="team-grid">
        {teams.map((team) => (
          <TeamCard key={team.id} team={team} />
        ))}
      </div>
    </div>
  )
}

export default Teams
