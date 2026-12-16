import { useState } from 'react'
import { Link } from 'react-router-dom'
import MatchCard from '../components/MatchCard'
import { simulateLeagueMatch } from '../utils/matchSimulator'
import { getTeams, readStorage } from '../utils/storage'
import { saveOrReplaceSimulatedMatch } from '../utils/updatePlayerStats'

function Matches() {
  const [teamFilter, setTeamFilter] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')
  const [simTeam1, setSimTeam1] = useState('')
  const [simTeam2, setSimTeam2] = useState('')
  const [simOvers, setSimOvers] = useState('5')
  const [activeSimId, setActiveSimId] = useState(null)
  const [matches, setMatches] = useState(() => readStorage('matches', []))

  const teams = getTeams()

  const handleQuickSimulate = () => {
    if (!simTeam1 || !simTeam2) {
      alert('Select Team 1 and Team 2 to simulate.')
      return
    }
    if (simTeam1 === simTeam2) {
      alert('Team 1 and Team 2 must be different.')
      return
    }
    const sim = simulateLeagueMatch(simTeam1, simTeam2, Number(simOvers) || 5)
    const updatedSeason = saveOrReplaceSimulatedMatch(sim, activeSimId)
    setMatches(updatedSeason)
    setActiveSimId(sim.id)
    alert(`Simulated: ${sim.team1} ${sim.score1} vs ${sim.team2} ${sim.score2} — ${sim.result}`)
  }

  const filtered = matches
    .filter(
      (m) =>
        teamFilter === '' ||
        m.team1 === teamFilter ||
        m.team2 === teamFilter
    )
    .slice()

  if (sortOrder === 'newest') {
    filtered.reverse()
  }

  return (
    <div className="matches">
      <h1>🏏 Season Matches</h1>

      <div className="record-card" style={{ marginBottom: 18 }}>
        <h2>🎲 Simulate League Match</h2>
        <p className="page-subtitle">
          Re-simulating the same match automatically replaces the older simulation with the newest result to avoid duplicates.
        </p>
        <div className="rcg-filter-bar centered" style={{ marginBottom: 0 }}>
          <select
            value={simTeam1}
            onChange={(e) => {
              setSimTeam1(e.target.value)
              setActiveSimId(null)
            }}
          >
            <option value="">Select Team 1</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <select
            value={simTeam2}
            onChange={(e) => {
              setSimTeam2(e.target.value)
              setActiveSimId(null)
            }}
          >
            <option value="">Select Team 2</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <select value={simOvers} onChange={(e) => setSimOvers(e.target.value)}>
            <option value="5">5 Overs (RCG League)</option>
            <option value="10">10 Overs</option>
            <option value="20">20 Overs</option>
          </select>

          <button
            type="button"
            onClick={handleQuickSimulate}
            disabled={!simTeam1 || !simTeam2 || simTeam1 === simTeam2}
          >
            {activeSimId ? '🔄 Re-Simulate (Replace Latest)' : '🎲 Simulate & Save Match'}
          </button>

          {activeSimId && (
            <button type="button" onClick={() => setActiveSimId(null)}>
              ➕ Start Next Match
            </button>
          )}
        </div>
      </div>

      <div className="rcg-filter-bar centered">
        <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
          <option value="">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.shortName}>
              {t.shortName} - {t.name}
            </option>
          ))}
        </select>

        <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
          <option value="newest">Sort: Newest First</option>
          <option value="oldest">Sort: Oldest First</option>
        </select>

        <Link to="/add-match">
          <button>+ Add / Scan Match</button>
        </Link>
      </div>

      {filtered.length === 0 ? (
        <p>No matches found.</p>
      ) : (
        <div className="rcg-match-grid">
          {filtered.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </div>
  )
}

export default Matches
