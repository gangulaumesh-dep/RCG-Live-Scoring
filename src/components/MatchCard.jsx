import { Link } from 'react-router-dom'
import { getTeamTheme, toDecimalOvers } from '../utils/storage'

function calcCRR(scoreStr, oversStr) {
  const runs = Number.parseInt(scoreStr, 10)
  const overs = toDecimalOvers(oversStr)
  if (!Number.isFinite(runs) || overs <= 0) return null
  return (runs / overs).toFixed(2)
}

function MatchCard({ match }) {
  const overs1 = match.oversTeam1 ?? match.overs1
  const overs2 = match.oversTeam2 ?? match.overs2
  const crr1 = calcCRR(match.score1, overs1)
  const crr2 = calcCRR(match.score2, overs2)
  const t1Theme = getTeamTheme(match.team1)
  const t2Theme = getTeamTheme(match.team2)

  return (
    <Link
      to={`/matches/${match.id}`}
      style={{ textDecoration: 'none', color: 'inherit' }}
    >
      <div className="match-card rcg-match-card">
        <div className="rcg-match-header">
          <span className="rcg-live-pill">
            {match.isGrandFinal ? '🏆 GRAND FINAL' : match.isPlayoff ? 'PLAYOFF' : 'RESULT'}
          </span>
          <span className="rcg-meta-text">
            Toss: {match.tossWinner || '-'} ({match.electedTo || '-'})
          </span>
        </div>

        <div className="rcg-score-rows">
          <div className={`rcg-score-row ${match.winner === match.team1 ? 'winner-row' : ''}`}>
            <span
              className="team-pill"
              style={{ borderColor: t1Theme.primary, color: t1Theme.primary, background: t1Theme.soft }}
            >
              {match.team1}
            </span>
            <span className="score-val">
              {match.score1 || '-'}
              {overs1 ? <small> ({overs1} ov)</small> : ''}
            </span>
            {crr1 && <span className="crr-tag">CRR {crr1}</span>}
          </div>

          <div className={`rcg-score-row ${match.winner === match.team2 ? 'winner-row' : ''}`}>
            <span
              className="team-pill"
              style={{ borderColor: t2Theme.primary, color: t2Theme.primary, background: t2Theme.soft }}
            >
              {match.team2}
            </span>
            <span className="score-val">
              {match.score2 || '-'}
              {overs2 ? <small> ({overs2} ov)</small> : ''}
            </span>
            {crr2 && <span className="crr-tag">CRR {crr2}</span>}
          </div>
        </div>

        <div className="rcg-match-footer">
          <span className="rcg-result-text">🏆 {match.result}</span>
          <span className="rcg-mom-tag">⭐ POTM: {match.manOfTheMatch || '-'}</span>
        </div>
      </div>
    </Link>
  )
}

export default MatchCard
