import { useParams } from 'react-router-dom'
import { readStorage } from '../utils/storage'

function InningsTables({ titleBat, titleBowl, batting, bowling }) {
  return (
    <>
      <h2>{titleBat}</h2>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Batsman</th>
              <th>R</th>
              <th>B</th>
              <th>SR</th>
            </tr>
          </thead>
          <tbody>
            {batting?.filter((p) => p.player).map((player, index) => {
              const sr =
                player.balls > 0
                  ? ((player.runs / player.balls) * 100).toFixed(1)
                  : '0.0'
              return (
                <tr key={index}>
                  <td>
                    {player.player}
                    {player.notOut ? '*' : ''}
                  </td>
                  <td>
                    <strong>{player.runs}</strong>
                  </td>
                  <td>{player.balls}</td>
                  <td>{sr}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h2>{titleBowl}</h2>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Bowler</th>
              <th>O</th>
              <th>R</th>
              <th>W</th>
              <th>Econ</th>
            </tr>
          </thead>
          <tbody>
            {bowling?.filter((p) => p.player).map((player, index) => {
              const econ =
                player.overs > 0 ? (player.runs / player.overs).toFixed(2) : '0.00'
              return (
                <tr key={index}>
                  <td>{player.player}</td>
                  <td>{player.overs}</td>
                  <td>{player.runs}</td>
                  <td>
                    <strong>{player.wickets}</strong>
                  </td>
                  <td>{econ}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

function MatchDetails() {
  const { id } = useParams()

  const allTimeMatches = readStorage('allTimeMatches', [])
  const seasonMatches = readStorage('matches', [])

  const match =
    allTimeMatches.find((m) => m.id === Number(id)) ||
    seasonMatches.find((m) => m.id === Number(id))

  if (!match) {
    return <h2>Match Not Found</h2>
  }

  const overs1 = match.oversTeam1 ?? match.overs1
  const overs2 = match.oversTeam2 ?? match.overs2

  return (
    <div className="team-details">
      <div className="record-card">
        {match.isGrandFinal && <span className="rcg-live-pill">🏆 GRAND FINAL · 4 INNINGS</span>}
        <h1>
          {match.team1} vs {match.team2}
        </h1>

        <p>
          🎯 Toss: <strong>{match.tossWinner || '-'}</strong> · Elected To:{' '}
          <strong>{match.electedTo || '-'}</strong>
        </p>

        <p>
          🏏 {match.team1}: <strong>{match.score1 || '-'}</strong>
          {overs1 ? ` (${overs1} ov)` : ''}
        </p>

        <p>
          🏏 {match.team2}: <strong>{match.score2 || '-'}</strong>
          {overs2 ? ` (${overs2} ov)` : ''}
        </p>

        <h2>🏆 {match.result}</h2>

        <h3>⭐ Man of the Match: {match.manOfTheMatch || '-'}</h3>
      </div>

      <InningsTables
        titleBat={`🏏 Innings 1 Batting (${match.battingTeam || match.team1})`}
        titleBowl={`🎯 Innings 1 Bowling (${match.bowlingTeam || match.team2})`}
        batting={match.batting}
        bowling={match.bowling}
      />

      <InningsTables
        titleBat={`🏏 Innings 2 Batting (${match.battingTeam2 || match.team2})`}
        titleBowl={`🎯 Innings 2 Bowling (${match.bowlingTeam2 || match.team1})`}
        batting={match.batting2}
        bowling={match.bowling2}
      />

      {(match.batting3?.length > 0 || match.bowling3?.length > 0) && (
        <InningsTables
          titleBat={`🏏 Innings 3 Batting — 2nd Innings (${match.battingTeam3 || match.team1})`}
          titleBowl={`🎯 Innings 3 Bowling (${match.bowlingTeam3 || match.team2})`}
          batting={match.batting3}
          bowling={match.bowling3}
        />
      )}

      {(match.batting4?.length > 0 || match.bowling4?.length > 0) && (
        <InningsTables
          titleBat={`🏏 Innings 4 Batting — 2nd Innings (${match.battingTeam4 || match.team2})`}
          titleBowl={`🎯 Innings 4 Bowling (${match.bowlingTeam4 || match.team1})`}
          batting={match.batting4}
          bowling={match.bowling4}
        />
      )}
    </div>
  )
}

export default MatchDetails
