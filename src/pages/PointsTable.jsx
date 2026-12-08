import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { computePointsTable, getTeams, readStorage, writeStorage } from '../utils/storage'

function PointsTable() {
  const navigate = useNavigate()
  const [sortMode, setSortMode] = useState('standings')
  const [leagueCompleted, setLeagueCompleted] = useState(
    () => readStorage('leagueCompleted', false) === true
  )

  const baseTeams = computePointsTable(getTeams(), readStorage('matches', []))

  const sortedTeams = [...baseTeams].sort((a, b) => {
    if (sortMode === 'nrr') return Number(b.nrr) - Number(a.nrr)
    if (sortMode === 'wins') return b.wins - a.wins || Number(b.nrr) - Number(a.nrr)
    if (sortMode === 'matches') return b.matches - a.matches
    return 0
  })

  const completeLeagueAndGo = () => {
    writeStorage('leagueCompleted', true)
    setLeagueCompleted(true)
    navigate('/playoffs')
  }

  return (
    <div className="points-table">
      <h1>📊 Points Table</h1>

      <div className="rcg-filter-bar centered">
        <select value={sortMode} onChange={(e) => setSortMode(e.target.value)}>
          <option value="standings">Sort: Official Standings (Pts + NRR)</option>
          <option value="nrr">Sort: Net Run Rate (NRR)</option>
          <option value="wins">Sort: Most Wins</option>
          <option value="matches">Sort: Matches Played</option>
        </select>

        <button onClick={completeLeagueAndGo}>
          {leagueCompleted
            ? '🏆 League Completed · Go to Playoffs →'
            : '🏁 League Completed · Go to Playoffs →'}
        </button>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Pos</th>
              <th>Team</th>
              <th>M</th>
              <th>W</th>
              <th>L</th>
              <th>Pts</th>
              <th>NRR</th>
              <th>Form</th>
            </tr>
          </thead>

          <tbody>
            {sortedTeams.map((team, index) => (
              <tr
                key={team.id}
                className={index < 6 ? 'qualifier' : ''}
              >
                <td>
                  {index + 1}{' '}
                  {index < 6 && <span className="q-badge">Q</span>}
                </td>
                <td>
                  <Link to={`/teams/${team.shortName}`} className="table-link">
                    <strong>{team.shortName}</strong> — {team.name}
                  </Link>
                </td>
                <td>{team.matches}</td>
                <td>{team.wins}</td>
                <td>{team.losses}</td>
                <td>
                  <strong>{team.points}</strong>
                </td>
                <td className={Number(team.nrr) >= 0 ? 'pos-nrr' : 'neg-nrr'}>
                  {Number(team.nrr) >= 0 ? `+${team.nrr}` : team.nrr}
                </td>
                <td>
                  <div className="form-pills">
                    {team.form.length === 0
                      ? '-'
                      : team.form.map((res, i) => (
                          <span
                            key={i}
                            className={`form-dot ${res === 'W' ? 'win' : 'loss'}`}
                          >
                            {res}
                          </span>
                        ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default PointsTable
