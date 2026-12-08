import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTeams, readStorage, writeStorage } from '../utils/storage'
import { recalculatePlayerStats } from '../utils/updatePlayerStats'

function Archive() {
  const navigate = useNavigate()
  const [matches, setMatches] = useState(() => readStorage('allTimeMatches', []))
  const [teamFilter, setTeamFilter] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')

  const teams = getTeams()

  const deleteMatch = (idToDelete) => {
    if (!window.confirm('Delete this match?')) {
      return
    }

    const updatedAllTime = matches.filter((m) => m.id !== idToDelete)
    setMatches(updatedAllTime)
    writeStorage('allTimeMatches', updatedAllTime)
    recalculatePlayerStats(updatedAllTime, 'allTimePlayerStats')

    const seasonMatches = readStorage('matches', [])
    const updatedSeason = seasonMatches.filter((m) => m.id !== idToDelete)
    if (updatedSeason.length !== seasonMatches.length) {
      writeStorage('matches', updatedSeason)
      recalculatePlayerStats(updatedSeason, 'seasonPlayerStats')
    }

    alert('Match Deleted!')
  }

  const displayed = matches
    .filter(
      (m) =>
        teamFilter === '' ||
        m.team1 === teamFilter ||
        m.team2 === teamFilter
    )
    .slice()

  if (sortOrder === 'newest') {
    displayed.reverse()
  }

  return (
    <div className="archive-page">
      <h1>📜 Match Archive</h1>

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
      </div>

      {displayed.length === 0 ? (
        <p>No archived matches yet.</p>
      ) : (
        displayed.map((match, index) => (
          <div key={match.id ?? index} className="record-card">
            <h2>
              {match.team1} vs {match.team2}
            </h2>

            <p>🏆 Winner: {match.winner}</p>

            <p>
              🏏 {match.team1}: {match.score1}
              {match.oversTeam1 ? ` (${match.oversTeam1} ov)` : ''}
            </p>

            <p>
              🏏 {match.team2}: {match.score2}
              {match.oversTeam2 ? ` (${match.oversTeam2} ov)` : ''}
            </p>

            <p>🎯 Toss: {match.tossWinner || '-'}</p>

            <p>⭐ POTM: {match.manOfTheMatch || '-'}</p>

            <div className="archive-actions">
              <button onClick={() => navigate(`/matches/${match.id}`)}>
                📋 Scorecard
              </button>

              <button
                onClick={() => {
                  writeStorage('editMatch', match)
                  navigate('/add-match')
                }}
              >
                ✏️ Edit Match
              </button>

              <button onClick={() => deleteMatch(match.id)}>
                🗑️ Delete Match
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

export default Archive
